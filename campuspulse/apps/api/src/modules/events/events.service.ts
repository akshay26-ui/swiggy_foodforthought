import { randomBytes } from 'node:crypto';
import type {
  CreateEventRequest,
  EventDetailResponse,
  EventListResponse,
  EventSummary,
  LiveProgressUpdate,
  PublicEventResponse,
  PublicEventsListResponse,
  PublishEventResponse,
  UserRole,
} from '@campuspulse/shared';
import { AppError } from '../../utils/errors.js';
import { DEFAULT_DEMO_TIERS, getTier } from '../pricing/tiers.js';
import type {
  EventRecord,
  EventsRepository,
  EventWithDetails,
} from './events.repository.js';
import { transition } from './state-machine.js';

export interface EventsActor {
  id: string;
  role: UserRole;
}

function toEventSummary(record: EventRecord): EventSummary {
  return {
    id: record.id,
    organiserId: record.organiserId,
    name: record.name,
    venue: record.venue,
    eventDate: record.eventDate.toISOString(),
    status: record.status,
    shareToken: record.shareToken,
    lockedCount: record.lockedCount,
    targetParticipants: record.targetParticipants,
    minThreshold: record.minThreshold,
    createdAt: record.createdAt.toISOString(),
  };
}

function toEventDetail(details: EventWithDetails): EventDetailResponse {
  return {
    ...toEventSummary(details.event),
    config: {
      budgetPerPerson: details.config.budgetPerPerson,
      expectedParticipants: details.config.expectedParticipants,
      targetParticipants: details.config.targetParticipants,
      minThreshold: details.config.minThreshold,
      selectionDeadline: details.config.selectionDeadline.toISOString(),
      autoOrderEnabled: details.config.autoOrderEnabled,
      vegNonvegSplit: details.config.vegNonvegSplit,
      deliveryTime: details.config.deliveryTime,
      sponsorContribution: details.config.sponsorContribution,
    },
    mealSlots: details.mealSlots.map((slot) => ({
      id: slot.id,
      eventId: slot.eventId,
      slot: slot.slot,
      deliveryTime: slot.deliveryTime,
    })),
  };
}

function toPublicEvent(details: EventWithDetails): PublicEventResponse {
  if (!details.event.shareToken) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Public event not found');
  }

  return {
    id: details.event.id,
    name: details.event.name,
    venue: details.event.venue,
    eventDate: details.event.eventDate.toISOString(),
    status: details.event.status,
    shareToken: details.event.shareToken,
    config: {
      budgetPerPerson: details.config.budgetPerPerson,
      expectedParticipants: details.config.expectedParticipants,
      targetParticipants: details.config.targetParticipants,
      minThreshold: details.config.minThreshold,
      selectionDeadline: details.config.selectionDeadline.toISOString(),
      autoOrderEnabled: details.config.autoOrderEnabled,
      vegNonvegSplit: details.config.vegNonvegSplit,
      deliveryTime: details.config.deliveryTime,
      sponsorContribution: details.config.sponsorContribution,
    },
    mealSlots: details.mealSlots.map((slot) => ({
      id: slot.id,
      eventId: slot.eventId,
      slot: slot.slot,
      deliveryTime: slot.deliveryTime,
    })),
  };
}

function generateShareToken(): string {
  return randomBytes(24).toString('base64url');
}

function toLiveProgress(details: EventWithDetails): LiveProgressUpdate {
  const resolution = getTier(details.event.lockedCount, DEFAULT_DEMO_TIERS);
  return {
    eventId: details.event.id,
    locked: details.event.lockedCount,
    target: details.config.targetParticipants,
    tier: resolution.tierName,
    pricePerMeal: resolution.pricePerMeal,
    nextTierAt: resolution.nextTierAt,
    nextTierPrice: resolution.nextTierPrice,
  };
}

export interface EventsService {
  createEvent(
    actor: EventsActor,
    input: CreateEventRequest,
  ): Promise<EventDetailResponse>;
  getEventById(
    actor: EventsActor,
    eventId: string,
  ): Promise<EventDetailResponse>;
  getEventProgress(
    actor: EventsActor,
    eventId: string,
  ): Promise<LiveProgressUpdate>;
  listEvents(actor: EventsActor): Promise<EventListResponse>;
  publishEvent(
    actor: EventsActor,
    eventId: string,
  ): Promise<PublishEventResponse>;
  listPublicEvents(): Promise<PublicEventsListResponse>;
  getPublicEventByShareToken(shareToken: string): Promise<PublicEventResponse>;
  getPublicEventProgress(shareToken: string): Promise<LiveProgressUpdate>;
}

export function createEventsService(deps: {
  repository: EventsRepository;
  onEventPublished?: (eventId: string) => Promise<void>;
}): EventsService {
  return {
    async createEvent(
      actor: EventsActor,
      input: CreateEventRequest,
    ): Promise<EventDetailResponse> {
      if (input.budgetPerPerson <= 0) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Budget per person must be greater than 0',
        );
      }
      if (input.targetParticipants < input.minThreshold) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'targetParticipants must be greater than or equal to minThreshold',
        );
      }

      const created = await deps.repository.create({
        organiserId: actor.id,
        name: input.name,
        venue: input.venue,
        eventDate: new Date(input.eventDate),
        config: {
          budgetPerPerson: input.budgetPerPerson,
          expectedParticipants:
            input.expectedParticipants ?? input.targetParticipants,
          targetParticipants: input.targetParticipants,
          minThreshold: input.minThreshold,
          selectionDeadline: new Date(input.selectionDeadline),
          autoOrderEnabled: input.autoOrderEnabled,
          vegNonvegSplit: input.vegNonvegSplit ?? null,
          deliveryTime: input.deliveryTime,
          sponsorContribution: input.sponsorContribution,
        },
        mealSlot: {
          slot: input.mealSlot,
          deliveryTime: input.deliveryTime,
        },
      });

      return toEventDetail(created);
    },

    async getEventById(
      actor: EventsActor,
      eventId: string,
    ): Promise<EventDetailResponse> {
      const found = await deps.repository.findByIdWithDetails(eventId);
      if (!found) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      const isOwner = found.event.organiserId === actor.id;
      const isAdmin = actor.role === 'ADMIN';
      if (found.event.status === 'DRAFT' && !isOwner && !isAdmin) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'You do not have permission to view this draft event',
        );
      }

      return toEventDetail(found);
    },

    async getEventProgress(
      actor: EventsActor,
      eventId: string,
    ): Promise<LiveProgressUpdate> {
      const found = await deps.repository.findByIdWithDetails(eventId);
      if (!found) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      const isOwner = found.event.organiserId === actor.id;
      const isAdmin = actor.role === 'ADMIN';
      if (found.event.status === 'DRAFT' && !isOwner && !isAdmin) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'You do not have permission to view this draft event',
        );
      }

      return toLiveProgress(found);
    },

    async listEvents(actor: EventsActor): Promise<EventListResponse> {
      let rows: EventRecord[];
      if (actor.role === 'ORGANISER') {
        rows = await deps.repository.listByOrganiser(actor.id);
      } else if (actor.role === 'ADMIN') {
        rows = await deps.repository.listAll();
      } else {
        rows = await deps.repository.listNonDraft();
      }

      return { events: rows.map(toEventSummary) };
    },

    async listPublicEvents(): Promise<PublicEventsListResponse> {
      const rows = await deps.repository.listNonDraft();
      return {
        events: rows
          .filter((row): row is EventRecord & { shareToken: string } =>
            Boolean(row.shareToken),
          )
          .map((row) => {
            const tier = getTier(row.lockedCount, DEFAULT_DEMO_TIERS);
            return {
              id: row.id,
              name: row.name,
              venue: row.venue,
              eventDate: row.eventDate.toISOString(),
              status: row.status,
              shareToken: row.shareToken,
              lockedCount: row.lockedCount,
              targetParticipants: row.targetParticipants,
              minThreshold: row.minThreshold,
              tier: tier.tierName,
              pricePerMeal: tier.pricePerMeal,
              nextTierAt: tier.nextTierAt,
              nextTierPrice: tier.nextTierPrice,
            };
          }),
      };
    },

    async publishEvent(
      actor: EventsActor,
      eventId: string,
    ): Promise<PublishEventResponse> {
      const found = await deps.repository.findByIdWithDetails(eventId);
      if (!found) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      if (found.event.organiserId !== actor.id && actor.role !== 'ADMIN') {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Only the event organiser can publish this event',
        );
      }

      // Enforce state machine transition (DRAFT -> OPEN)
      transition(found.event.status, 'OPEN');

      const shareToken = generateShareToken();
      const updated = await deps.repository.publish({
        eventId: found.event.id,
        actorId: actor.id,
        shareToken,
      });

      if (deps.onEventPublished) {
        await deps.onEventPublished(updated.id);
      }

      return {
        event: toEventSummary(updated),
        shareToken,
      };
    },

    async getPublicEventByShareToken(
      shareToken: string,
    ): Promise<PublicEventResponse> {
      const found =
        await deps.repository.findByShareTokenWithDetails(shareToken);
      if (!found || found.event.status === 'DRAFT') {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Public event not found');
      }

      return toPublicEvent(found);
    },

    async getPublicEventProgress(
      shareToken: string,
    ): Promise<LiveProgressUpdate> {
      const found =
        await deps.repository.findByShareTokenWithDetails(shareToken);
      if (!found || found.event.status === 'DRAFT') {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Public event not found');
      }

      return toLiveProgress(found);
    },
  };
}
