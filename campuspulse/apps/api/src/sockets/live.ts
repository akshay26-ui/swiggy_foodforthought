import type { Server as HttpServer } from 'node:http';
import {
  LiveBatchUpdateSchema,
  LiveJoinEventRequestSchema,
  LiveProgressUpdateSchema,
  PantryLowStockEventSchema,
  type LiveBatchUpdate,
  type LiveJoinEventAck,
  type LiveProgressUpdate,
  type PantryLowStockEvent,
} from '@campuspulse/shared';
import { Server, type Namespace, type Socket } from 'socket.io';
import { z } from 'zod';
import { verifyAccessToken, type JwtPayload } from '../modules/auth/jwt.js';
import type { EventsRepository } from '../modules/events/events.repository.js';
import {
  DEFAULT_DEMO_TIERS,
  getTier,
  type PricingTier,
} from '../modules/pricing/tiers.js';
import type { DomainEventBus } from '../utils/event-bus.js';
import { logger, type Logger } from '../utils/logger.js';

export const LIVE_NAMESPACE = '/live' as const;

export function getEventRoomName(eventId: string): string {
  return `event:${eventId}`;
}

export interface ClientToServerEvents {
  'event:join': (
    payload: unknown,
    ack?: (response: LiveJoinEventAck) => void,
  ) => void;
  'event:leave': (
    payload: unknown,
    ack?: (response: { ok: boolean }) => void,
  ) => void;
}

export interface ServerToClientEvents {
  'progress:update': (payload: LiveProgressUpdate) => void;
  'batch:update': (payload: LiveBatchUpdate) => void;
  'pantry:low-stock': (payload: PantryLowStockEvent) => void;
}

export type InterServerEvents = Record<string, never>;

export interface LiveSocketData {
  user?: JwtPayload;
  publicEventId?: string;
  shareToken?: string;
}

type LiveSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  LiveSocketData
>;

const LeaveEventPayloadSchema = z.object({
  eventId: z.string().uuid(),
});

const ALLOWED_JWT_JOIN_ROLES = new Set(['STUDENT', 'ORGANISER']);

function readStringValue(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  return undefined;
}

function extractJwtToken(socket: LiveSocket): string | undefined {
  const fromAuth = readStringValue(socket.handshake.auth['token']);
  if (fromAuth) return fromAuth;

  const authHeader = readStringValue(socket.handshake.headers.authorization);
  if (authHeader?.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    return bearer.length > 0 ? bearer : undefined;
  }

  return undefined;
}

function extractShareToken(socket: LiveSocket): string | undefined {
  const fromAuth = readStringValue(socket.handshake.auth['shareToken']);
  if (fromAuth) return fromAuth;

  const fromQuery = readStringValue(socket.handshake.query['shareToken']);
  return fromQuery;
}

export interface LiveSocketServerDependencies {
  httpServer: HttpServer;
  corsOrigin: string | string[];
  jwtSecret: string;
  eventsRepository: Pick<
    EventsRepository,
    'findByIdWithDetails' | 'findByShareTokenWithDetails'
  >;
  eventBus: DomainEventBus;
  getEventTiers?: (eventId: string) => Promise<readonly PricingTier[] | null>;
  log?: Logger;
}

export interface LiveSocketServer {
  io: Server<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    LiveSocketData
  >;
  namespace: Namespace<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    LiveSocketData
  >;
  emitBatchUpdate(payload: LiveBatchUpdate): void;
  emitProgressUpdate(payload: LiveProgressUpdate): void;
  emitPantryLowStock(payload: PantryLowStockEvent): void;
  close(): Promise<void>;
}

export function createLiveSocketServer(
  deps: LiveSocketServerDependencies,
): LiveSocketServer {
  const log = deps.log ?? logger;

  const io = new Server<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    LiveSocketData
  >(deps.httpServer, {
    cors: {
      origin: deps.corsOrigin,
      credentials: true,
    },
  });

  const namespace = io.of(LIVE_NAMESPACE);

  namespace.use(async (socket, next) => {
    const token = extractJwtToken(socket);
    const shareToken = extractShareToken(socket);

    if (token) {
      try {
        socket.data.user = verifyAccessToken(token, deps.jwtSecret);
        next();
      } catch {
        next(new Error('UNAUTHORIZED: Invalid or expired token'));
      }
      return;
    }

    if (shareToken) {
      try {
        const found =
          await deps.eventsRepository.findByShareTokenWithDetails(shareToken);
        if (!found || found.event.status === 'DRAFT') {
          next(new Error('FORBIDDEN: Invalid share token'));
          return;
        }
        socket.data.publicEventId = found.event.id;
        socket.data.shareToken = shareToken;
        next();
      } catch (err) {
        log.error({ err }, 'Failed to validate socket share token');
        next(new Error('INTERNAL_ERROR: Unable to validate share token'));
      }
      return;
    }

    next(new Error('UNAUTHORIZED: Authentication required'));
  });

  namespace.on('connection', (socket) => {
    if (socket.data.publicEventId) {
      void socket.join(getEventRoomName(socket.data.publicEventId));
    }

    socket.on('event:join', async (rawPayload, ack) => {
      const reply = (response: LiveJoinEventAck): void => {
        if (typeof ack === 'function') {
          ack(response);
        }
      };

      const parsed = LiveJoinEventRequestSchema.safeParse(rawPayload);
      if (!parsed.success) {
        reply({
          ok: false,
          code: 'VALIDATION_ERROR',
          message:
            parsed.error.issues[0]?.message ?? 'Invalid join event payload',
        });
        return;
      }

      const { eventId, shareToken } = parsed.data;

      try {
        if (shareToken) {
          const found =
            await deps.eventsRepository.findByShareTokenWithDetails(shareToken);
          if (!found || found.event.status === 'DRAFT') {
            reply({
              ok: false,
              code: 'EVENT_NOT_FOUND',
              message: 'Public event not found',
            });
            return;
          }
          if (eventId && eventId !== found.event.id) {
            reply({
              ok: false,
              code: 'FORBIDDEN',
              message: 'Share token does not match requested event',
            });
            return;
          }
          const room = getEventRoomName(found.event.id);
          await socket.join(room);
          reply({ ok: true, eventId: found.event.id, room });
          return;
        }

        const user = socket.data.user;
        if (!user) {
          reply({
            ok: false,
            code: 'UNAUTHORIZED',
            message: 'Authentication required to join by eventId',
          });
          return;
        }

        if (!ALLOWED_JWT_JOIN_ROLES.has(user.role)) {
          reply({
            ok: false,
            code: 'FORBIDDEN',
            message: 'Only students and organisers can join event rooms',
          });
          return;
        }

        const found = await deps.eventsRepository.findByIdWithDetails(eventId!);
        if (!found) {
          reply({
            ok: false,
            code: 'EVENT_NOT_FOUND',
            message: 'Event not found',
          });
          return;
        }

        if (
          found.event.status === 'DRAFT' &&
          (user.role !== 'ORGANISER' || found.event.organiserId !== user.sub)
        ) {
          reply({
            ok: false,
            code: 'FORBIDDEN',
            message: 'You do not have permission to join this draft event',
          });
          return;
        }

        const room = getEventRoomName(found.event.id);
        await socket.join(room);
        reply({ ok: true, eventId: found.event.id, room });
      } catch (err) {
        log.error({ err, eventId }, 'Failed to join live event room');
        reply({
          ok: false,
          code: 'EVENT_NOT_FOUND',
          message: 'Unable to join event room',
        });
      }
    });

    socket.on('event:leave', async (rawPayload, ack) => {
      const parsed = LeaveEventPayloadSchema.safeParse(rawPayload);
      if (!parsed.success) {
        ack?.({ ok: false });
        return;
      }
      await socket.leave(getEventRoomName(parsed.data.eventId));
      ack?.({ ok: true });
    });
  });

  const unsubscribe = deps.eventBus.onParticipantLocked(async (payload) => {
    try {
      const found = await deps.eventsRepository.findByIdWithDetails(
        payload.eventId,
      );
      if (!found) {
        log.warn(
          { eventId: payload.eventId },
          'Skipped progress:update because event was not found',
        );
        return;
      }

      const customTiers = deps.getEventTiers
        ? await deps.getEventTiers(payload.eventId)
        : null;
      const tiers =
        customTiers && customTiers.length > 0
          ? customTiers
          : DEFAULT_DEMO_TIERS;

      const resolution = getTier(payload.lockedCount, tiers);
      const update: LiveProgressUpdate = LiveProgressUpdateSchema.parse({
        eventId: payload.eventId,
        locked: payload.lockedCount,
        target: found.config.targetParticipants,
        tier: resolution.tierName,
        pricePerMeal: resolution.pricePerMeal,
        nextTierAt: resolution.nextTierAt,
        nextTierPrice: resolution.nextTierPrice,
      });

      namespace
        .to(getEventRoomName(payload.eventId))
        .emit('progress:update', update);
    } catch (err) {
      log.error(
        { err, eventId: payload.eventId },
        'Failed to broadcast progress:update',
      );
    }
  });

  return {
    io,
    namespace,
    emitBatchUpdate(payload: LiveBatchUpdate): void {
      const validated = LiveBatchUpdateSchema.parse(payload);
      namespace
        .to(getEventRoomName(validated.eventId))
        .emit('batch:update', validated);
    },
    emitProgressUpdate(payload: LiveProgressUpdate): void {
      const validated = LiveProgressUpdateSchema.parse(payload);
      namespace
        .to(getEventRoomName(validated.eventId))
        .emit('progress:update', validated);
    },
    emitPantryLowStock(payload: PantryLowStockEvent): void {
      const validated = PantryLowStockEventSchema.parse(payload);
      namespace.emit('pantry:low-stock', validated);
    },
    async close(): Promise<void> {
      unsubscribe();
      await io.close();
    },
  };
}
