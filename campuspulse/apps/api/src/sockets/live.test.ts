import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type {
  LiveJoinEventAck,
  LiveProgressUpdate,
  ParticipantStatus,
} from '@campuspulse/shared';
import { io as createClient, type Socket } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';
import { signAccessToken } from '../modules/auth/jwt.js';
import type { EventWithDetails } from '../modules/events/events.repository.js';
import {
  createLockService,
  type LockRepository,
  type LockSnapshot,
} from '../modules/participants/lock.service.js';
import { createDomainEventBus } from '../utils/event-bus.js';
import {
  createLiveSocketServer,
  getEventRoomName,
  LIVE_NAMESPACE,
  type LiveSocketServer,
} from './live.js';

const JWT_SECRET = 'test-socket-jwt-secret-at-least-16-chars';
const EVENT_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_EVENT_ID = '99999999-9999-4999-8999-999999999999';
const ORGANISER_ID = '22222222-2222-4222-8222-222222222222';
const STUDENT_ID = '33333333-3333-4333-8333-333333333333';
const CAPTAIN_ID = '44444444-4444-4444-8444-444444444444';
const PARTICIPANT_ID = '55555555-5555-4555-8555-555555555555';
const PAYMENT_ID = '66666666-6666-4666-8666-666666666666';
const SHARE_TOKEN = 'hacknight-2027-public-share-token';
const FUTURE_DEADLINE = new Date('2030-02-15T13:30:00.000Z');
const NOW = new Date('2027-02-15T10:00:00.000Z');

function makeEvent(overrides: {
  id: string;
  shareToken: string | null;
  status?: EventWithDetails['event']['status'];
  targetParticipants?: number;
  lockedCount?: number;
}): EventWithDetails {
  const target = overrides.targetParticipants ?? 150;
  return {
    event: {
      id: overrides.id,
      organiserId: ORGANISER_ID,
      name: 'HackNight 2027',
      venue: 'Main Auditorium',
      eventDate: new Date('2027-02-15T15:15:00.000Z'),
      status: overrides.status ?? 'LOCKING',
      shareToken: overrides.shareToken,
      lockedCount: overrides.lockedCount ?? 49,
      targetParticipants: target,
      minThreshold: 50,
      createdAt: NOW,
    },
    config: {
      eventId: overrides.id,
      budgetPerPerson: 150,
      expectedParticipants: target,
      targetParticipants: target,
      minThreshold: 50,
      selectionDeadline: FUTURE_DEADLINE,
      autoOrderEnabled: true,
      vegNonvegSplit: { veg: 60, nonVeg: 40 },
      deliveryTime: '20:45',
      sponsorContribution: 0,
    },
    mealSlots: [],
  };
}

function waitForConnect(socket: Socket): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('Socket connect timed out'));
    }, 3000);
    socket.once('connect', () => {
      clearTimeout(timer);
      resolve();
    });
    socket.once('connect_error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function waitForConnectError(socket: Socket): Promise<Error> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('Expected connect_error but timed out'));
    }, 3000);
    socket.once('connect', () => {
      clearTimeout(timer);
      reject(new Error('Expected connection to be rejected, but it connected'));
    });
    socket.once('connect_error', (err) => {
      clearTimeout(timer);
      resolve(err);
    });
  });
}

function emitJoin(
  socket: Socket,
  payload: { eventId?: string; shareToken?: string },
): Promise<LiveJoinEventAck> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('event:join ack timed out'));
    }, 3000);
    socket.emit('event:join', payload, (ack: LiveJoinEventAck) => {
      clearTimeout(timer);
      resolve(ack);
    });
  });
}

function waitForProgressUpdate(socket: Socket): Promise<LiveProgressUpdate> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('progress:update timed out'));
    }, 3000);
    socket.once('progress:update', (payload: LiveProgressUpdate) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

interface TestContext {
  baseUrl: string;
  lockService: ReturnType<typeof createLockService>;
  trackClient: (client: Socket) => Socket;
  close: () => Promise<void>;
}

async function setupServer(initialLockedCount = 49): Promise<TestContext> {
  let participantStatus: ParticipantStatus = 'SELECTED';
  let lockedCount = initialLockedCount;

  const eventsById = new Map<string, EventWithDetails>([
    [
      EVENT_ID,
      makeEvent({ id: EVENT_ID, shareToken: SHARE_TOKEN, lockedCount }),
    ],
    [
      OTHER_EVENT_ID,
      makeEvent({
        id: OTHER_EVENT_ID,
        shareToken: 'other-event-share-token-1234',
        lockedCount: 5,
      }),
    ],
  ]);

  const eventsRepository = {
    async findByIdWithDetails(id: string): Promise<EventWithDetails | null> {
      return eventsById.get(id) ?? null;
    },
    async findByShareTokenWithDetails(
      shareToken: string,
    ): Promise<EventWithDetails | null> {
      for (const evt of eventsById.values()) {
        if (evt.event.shareToken === shareToken) return evt;
      }
      return null;
    },
  };

  const lockRepository: LockRepository = {
    async runInTransaction(fn) {
      return fn({
        async getSnapshot(
          participantId,
          paymentId,
        ): Promise<LockSnapshot | null> {
          if (participantId !== PARTICIPANT_ID) return null;
          return {
            participant: {
              id: PARTICIPANT_ID,
              eventId: EVENT_ID,
              userId: STUDENT_ID,
              status: participantStatus,
            },
            event: {
              id: EVENT_ID,
              status: 'LOCKING',
              selectionDeadline: FUTURE_DEADLINE,
            },
            payment: paymentId
              ? {
                  id: paymentId,
                  participantId: PARTICIPANT_ID,
                  status: 'SUCCESS',
                }
              : null,
            lockedCount,
          };
        },
        async markLocked() {
          participantStatus = 'LOCKED';
          lockedCount += 1;
          return { lockedCount };
        },
      });
    },
  };

  const eventBus = createDomainEventBus();
  const lockService = createLockService({ lockRepository, eventBus });

  const httpServer: HttpServer = createServer();
  const liveServer: LiveSocketServer = createLiveSocketServer({
    httpServer,
    corsOrigin: '*',
    jwtSecret: JWT_SECRET,
    eventsRepository,
    eventBus,
  });

  await new Promise<void>((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => resolve());
  });
  const address = httpServer.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}${LIVE_NAMESPACE}`;

  const clients: Socket[] = [];

  return {
    baseUrl,
    lockService,
    trackClient(client: Socket) {
      clients.push(client);
      return client;
    },
    async close() {
      for (const client of clients) {
        if (client.connected) {
          client.disconnect();
        } else {
          client.close();
        }
      }
      await liveServer.close();
      if (httpServer.listening) {
        await new Promise<void>((resolve) => {
          httpServer.close(() => resolve());
        });
      }
    },
  };
}

describe('Socket.IO /live namespace integration', () => {
  let ctx: TestContext | null = null;

  afterEach(async () => {
    if (ctx) {
      await ctx.close();
      ctx = null;
    }
  });

  it('broadcasts progress:update to two connected clients when a participant locks', async () => {
    ctx = await setupServer(49);

    const studentToken = signAccessToken(
      { id: STUDENT_ID, email: 'student@campus.edu', role: 'STUDENT' },
      JWT_SECRET,
    );
    const organiserToken = signAccessToken(
      { id: ORGANISER_ID, email: 'organiser@campus.edu', role: 'ORGANISER' },
      JWT_SECRET,
    );

    const studentClient = ctx.trackClient(
      createClient(ctx.baseUrl, {
        transports: ['websocket'],
        auth: { token: studentToken },
      }),
    );
    const organiserClient = ctx.trackClient(
      createClient(ctx.baseUrl, {
        transports: ['websocket'],
        auth: { token: organiserToken },
      }),
    );

    await Promise.all([
      waitForConnect(studentClient),
      waitForConnect(organiserClient),
    ]);

    const [studentJoin, organiserJoin] = await Promise.all([
      emitJoin(studentClient, { eventId: EVENT_ID }),
      emitJoin(organiserClient, { eventId: EVENT_ID }),
    ]);

    expect(studentJoin).toEqual({
      ok: true,
      eventId: EVENT_ID,
      room: getEventRoomName(EVENT_ID),
    });
    expect(organiserJoin).toEqual({
      ok: true,
      eventId: EVENT_ID,
      room: getEventRoomName(EVENT_ID),
    });

    const studentUpdatePromise = waitForProgressUpdate(studentClient);
    const organiserUpdatePromise = waitForProgressUpdate(organiserClient);

    const lockResult = await ctx.lockService.lockFromPayment(
      {
        participantId: PARTICIPANT_ID,
        paymentId: PAYMENT_ID,
        actorId: STUDENT_ID,
      },
      { now: NOW },
    );
    expect(lockResult.locked).toBe(true);
    expect(lockResult.lockedCount).toBe(50);

    const [studentUpdate, organiserUpdate] = await Promise.all([
      studentUpdatePromise,
      organiserUpdatePromise,
    ]);

    const expected: LiveProgressUpdate = {
      eventId: EVENT_ID,
      locked: 50,
      target: 150,
      tier: 'Tier 50 (50–99)',
      pricePerMeal: 150,
      nextTierAt: 100,
      nextTierPrice: 140,
    };

    expect(studentUpdate).toEqual(expected);
    expect(organiserUpdate).toEqual(expected);
  });

  it('allows public clients to join with a valid share token and receive updates', async () => {
    ctx = await setupServer(99);

    const publicClient = ctx.trackClient(
      createClient(ctx.baseUrl, {
        transports: ['websocket'],
        auth: { shareToken: SHARE_TOKEN },
      }),
    );
    const otherRoomClient = ctx.trackClient(
      createClient(ctx.baseUrl, {
        transports: ['websocket'],
        auth: { shareToken: 'other-event-share-token-1234' },
      }),
    );

    await Promise.all([
      waitForConnect(publicClient),
      waitForConnect(otherRoomClient),
    ]);

    let receivedInOtherRoom = false;
    otherRoomClient.on('progress:update', () => {
      receivedInOtherRoom = true;
    });

    const updatePromise = waitForProgressUpdate(publicClient);

    await ctx.lockService.lockFromPayment(
      {
        participantId: PARTICIPANT_ID,
        paymentId: PAYMENT_ID,
        actorId: STUDENT_ID,
      },
      { now: NOW },
    );

    const update = await updatePromise;
    expect(update).toEqual({
      eventId: EVENT_ID,
      locked: 100,
      target: 150,
      tier: 'Tier 100 (100–149)',
      pricePerMeal: 140,
      nextTierAt: 150,
      nextTierPrice: 125,
    });

    // Give Socket.IO a brief tick to verify the unrelated room received nothing
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(receivedInOtherRoom).toBe(false);
  });

  it('validates JWT/share token on connection and restricts eventId joins to students/organisers', async () => {
    ctx = await setupServer(10);

    const unauthClient = ctx.trackClient(
      createClient(ctx.baseUrl, {
        transports: ['websocket'],
        reconnection: false,
      }),
    );
    const unauthError = await waitForConnectError(unauthClient);
    expect(unauthError.message).toMatch(/UNAUTHORIZED/);

    const badJwtClient = ctx.trackClient(
      createClient(ctx.baseUrl, {
        transports: ['websocket'],
        reconnection: false,
        auth: { token: 'not-a-valid-jwt' },
      }),
    );
    const badJwtError = await waitForConnectError(badJwtClient);
    expect(badJwtError.message).toMatch(/UNAUTHORIZED/);

    const badShareClient = ctx.trackClient(
      createClient(ctx.baseUrl, {
        transports: ['websocket'],
        reconnection: false,
        auth: { shareToken: 'unknown-share-token' },
      }),
    );
    const badShareError = await waitForConnectError(badShareClient);
    expect(badShareError.message).toMatch(/FORBIDDEN/);

    const captainToken = signAccessToken(
      { id: CAPTAIN_ID, email: 'captain@campus.edu', role: 'CAPTAIN' },
      JWT_SECRET,
    );
    const captainClient = ctx.trackClient(
      createClient(ctx.baseUrl, {
        transports: ['websocket'],
        auth: { token: captainToken },
      }),
    );
    await waitForConnect(captainClient);

    const deniedById = await emitJoin(captainClient, { eventId: EVENT_ID });
    expect(deniedById).toMatchObject({ ok: false, code: 'FORBIDDEN' });

    const allowedByShare = await emitJoin(captainClient, {
      shareToken: SHARE_TOKEN,
    });
    expect(allowedByShare).toEqual({
      ok: true,
      eventId: EVENT_ID,
      room: getEventRoomName(EVENT_ID),
    });
  });
});
