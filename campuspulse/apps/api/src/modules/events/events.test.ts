import { randomUUID } from 'node:crypto';
import {
  ApiErrorSchema,
  EventDetailResponseSchema,
  EventListResponseSchema,
  PublicEventResponseSchema,
  PublishEventResponseSchema,
} from '@campuspulse/shared';
import type { Express } from 'express';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { signAccessToken } from '../auth/jwt.js';
import type {
  CreateEventRecordInput,
  EventRecord,
  EventsRepository,
  EventWithDetails,
} from './events.repository.js';
import {
  createEventsRouter,
  createPublicEventsRouter,
} from './events.router.js';
import { createEventsService } from './events.service.js';

const TEST_JWT_SECRET = 'campuspulse-events-test-secret-12345';

const ORGANISER_1 = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'org1@campuspulse.demo',
  role: 'ORGANISER' as const,
};

const ORGANISER_2 = {
  id: '22222222-2222-4222-8222-222222222222',
  email: 'org2@campuspulse.demo',
  role: 'ORGANISER' as const,
};

const STUDENT_1 = {
  id: '33333333-3333-4333-8333-333333333333',
  email: 'student1@campuspulse.demo',
  role: 'STUDENT' as const,
};

function createInMemoryEventsRepository(): EventsRepository {
  const store = new Map<string, EventWithDetails>();

  return {
    async create(input: CreateEventRecordInput): Promise<EventWithDetails> {
      const id = randomUUID();
      const event: EventRecord = {
        id,
        organiserId: input.organiserId,
        name: input.name,
        venue: input.venue,
        eventDate: input.eventDate,
        status: 'DRAFT',
        shareToken: null,
        lockedCount: 0,
        targetParticipants: input.config.targetParticipants,
        minThreshold: input.config.minThreshold,
        createdAt: new Date(),
      };
      const details: EventWithDetails = {
        event,
        config: { eventId: id, ...input.config },
        mealSlots: [
          {
            id: randomUUID(),
            eventId: id,
            slot: input.mealSlot.slot,
            deliveryTime: input.mealSlot.deliveryTime,
          },
        ],
      };
      store.set(id, details);
      return details;
    },

    async findByIdWithDetails(id: string): Promise<EventWithDetails | null> {
      return store.get(id) ?? null;
    },

    async findByShareTokenWithDetails(
      shareToken: string,
    ): Promise<EventWithDetails | null> {
      for (const entry of store.values()) {
        if (entry.event.shareToken === shareToken) return entry;
      }
      return null;
    },

    async listByOrganiser(organiserId: string): Promise<EventRecord[]> {
      return [...store.values()]
        .filter((e) => e.event.organiserId === organiserId)
        .map((e) => e.event);
    },

    async listByStatus(status): Promise<EventRecord[]> {
      return [...store.values()]
        .filter((e) => e.event.status === status)
        .map((e) => e.event);
    },

    async listNonDraft(): Promise<EventRecord[]> {
      return [...store.values()]
        .filter((e) => e.event.status !== 'DRAFT')
        .map((e) => e.event);
    },

    async listAll(): Promise<EventRecord[]> {
      return [...store.values()].map((e) => e.event);
    },

    async publish({ eventId, shareToken }): Promise<EventRecord> {
      const existing = store.get(eventId);
      if (!existing) throw new Error('Event not found');
      const updated: EventRecord = {
        ...existing.event,
        status: 'OPEN',
        shareToken,
      };
      store.set(eventId, { ...existing, event: updated });
      return updated;
    },

    async transitionStatus({ eventId, to }): Promise<EventRecord> {
      const existing = store.get(eventId);
      if (!existing) throw new Error('Event not found');
      const updated: EventRecord = { ...existing.event, status: to };
      store.set(eventId, { ...existing, event: updated });
      return updated;
    },
  };
}

async function withServer(
  app: Express,
  fn: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = app.listen(0);
  try {
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Expected TCP server address');
    }
    await fn(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

function buildApp(repository = createInMemoryEventsRepository()): Express {
  const eventsService = createEventsService({ repository });
  return createApp({
    corsOrigin: 'http://localhost:5173',
    checkDb: async () => undefined,
    eventsRouter: createEventsRouter({
      eventsService,
      jwtSecret: TEST_JWT_SECRET,
    }),
    publicEventsRouter: createPublicEventsRouter({ eventsService }),
  });
}

const VALID_EVENT_BODY = {
  name: 'HackNight 2027',
  venue: 'College Auditorium',
  eventDate: '2027-02-15T15:15:00.000Z',
  budgetPerPerson: 150,
  targetParticipants: 150,
  minThreshold: 50,
  selectionDeadline: '2027-02-15T13:30:00.000Z',
  autoOrderEnabled: true,
  vegNonvegSplit: { veg: 90, nonVeg: 60 },
  deliveryTime: '20:45',
  sponsorContribution: 0,
  mealSlot: 'DINNER',
};

describe('events module endpoints', () => {
  it('validates event creation, enforces ORGANISER role, and creates in DRAFT', async () => {
    const app = buildApp();
    const org1Token = signAccessToken(ORGANISER_1, TEST_JWT_SECRET);
    const studentToken = signAccessToken(STUDENT_1, TEST_JWT_SECRET);

    await withServer(app, async (baseUrl) => {
      const forbidden = await fetch(`${baseUrl}/events`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify(VALID_EVENT_BODY),
      });
      expect(forbidden.status).toBe(403);

      const badThreshold = await fetch(`${baseUrl}/events`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${org1Token}`,
        },
        body: JSON.stringify({
          ...VALID_EVENT_BODY,
          targetParticipants: 30,
          minThreshold: 50,
        }),
      });
      expect(badThreshold.status).toBe(400);
      expect(ApiErrorSchema.parse(await badThreshold.json()).error.code).toBe(
        'VALIDATION_ERROR',
      );

      const badBudget = await fetch(`${baseUrl}/events`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${org1Token}`,
        },
        body: JSON.stringify({ ...VALID_EVENT_BODY, budgetPerPerson: 0 }),
      });
      expect(badBudget.status).toBe(400);

      const createdRes = await fetch(`${baseUrl}/events`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${org1Token}`,
        },
        body: JSON.stringify(VALID_EVENT_BODY),
      });
      expect(createdRes.status).toBe(201);
      const created = EventDetailResponseSchema.parse(await createdRes.json());
      expect(created.status).toBe('DRAFT');
      expect(created.shareToken).toBeNull();
      expect(created.config.budgetPerPerson).toBe(150);
    });
  });

  it('scopes GET /events by role, publishes DRAFT → OPEN with shareToken, and serves public endpoint', async () => {
    const repository = createInMemoryEventsRepository();
    const app = buildApp(repository);
    const org1Token = signAccessToken(ORGANISER_1, TEST_JWT_SECRET);
    const org2Token = signAccessToken(ORGANISER_2, TEST_JWT_SECRET);
    const studentToken = signAccessToken(STUDENT_1, TEST_JWT_SECRET);

    await withServer(app, async (baseUrl) => {
      const event1 = EventDetailResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/events`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${org1Token}`,
            },
            body: JSON.stringify(VALID_EVENT_BODY),
          })
        ).json(),
      );

      await fetch(`${baseUrl}/events`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${org2Token}`,
        },
        body: JSON.stringify({ ...VALID_EVENT_BODY, name: 'Other Event' }),
      });

      // Organiser 1 sees only own event
      const org1List = EventListResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/events`, {
            headers: { authorization: `Bearer ${org1Token}` },
          })
        ).json(),
      );
      expect(org1List.events.map((e) => e.id)).toEqual([event1.id]);
      expect(org1List.events[0]?.lockedCount).toBe(0);
      expect(org1List.events[0]?.targetParticipants).toBe(150);
      expect(org1List.events[0]?.minThreshold).toBe(50);

      // Student sees no OPEN events before publish
      const studentBefore = EventListResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/events`, {
            headers: { authorization: `Bearer ${studentToken}` },
          })
        ).json(),
      );
      expect(studentBefore.events).toHaveLength(0);

      // Student cannot view DRAFT event
      const studentDraft = await fetch(`${baseUrl}/events/${event1.id}`, {
        headers: { authorization: `Bearer ${studentToken}` },
      });
      expect(studentDraft.status).toBe(403);

      // Other organiser cannot publish event1
      const otherPublish = await fetch(
        `${baseUrl}/events/${event1.id}/publish`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${org2Token}` },
        },
      );
      expect(otherPublish.status).toBe(403);

      // Owner publishes DRAFT -> OPEN
      const publishRes = await fetch(`${baseUrl}/events/${event1.id}/publish`, {
        method: 'POST',
        headers: { authorization: `Bearer ${org1Token}` },
      });
      expect(publishRes.status).toBe(200);
      const published = PublishEventResponseSchema.parse(
        await publishRes.json(),
      );
      expect(published.event.status).toBe('OPEN');
      expect(published.shareToken.length).toBeGreaterThanOrEqual(16);

      // Re-publishing OPEN -> OPEN throws InvalidTransitionError (409)
      const republish = await fetch(`${baseUrl}/events/${event1.id}/publish`, {
        method: 'POST',
        headers: { authorization: `Bearer ${org1Token}` },
      });
      expect(republish.status).toBe(409);
      expect(ApiErrorSchema.parse(await republish.json()).error.code).toBe(
        'INVALID_TRANSITION',
      );

      // Student now sees the OPEN event
      const studentAfter = EventListResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/events`, {
            headers: { authorization: `Bearer ${studentToken}` },
          })
        ).json(),
      );
      expect(studentAfter.events.map((e) => e.id)).toEqual([event1.id]);

      // Public endpoint serves the published event without auth
      const publicRes = await fetch(
        `${baseUrl}/public/events/${published.shareToken}`,
      );
      expect(publicRes.status).toBe(200);
      const publicEvent = PublicEventResponseSchema.parse(
        await publicRes.json(),
      );
      expect(publicEvent.name).toBe('HackNight 2027');
      expect(publicEvent.status).toBe('OPEN');

      // Unknown shareToken returns 404
      const missingPublic = await fetch(
        `${baseUrl}/public/events/nonexistent-share-token-xyz`,
      );
      expect(missingPublic.status).toBe(404);

      // Public list endpoint returns published events with tier info
      const publicListRes = await fetch(`${baseUrl}/public/events`);
      expect(publicListRes.status).toBe(200);
      const publicListJson = (await publicListRes.json()) as {
        events: Array<{ id: string; shareToken: string; status: string }>;
      };
      expect(publicListJson.events.map((e) => e.id)).toEqual([event1.id]);

      // Transition OPEN -> NEGOTIATING -> LOCKING and verify students still see it
      await repository.transitionStatus({
        eventId: event1.id,
        from: 'OPEN',
        to: 'LOCKING',
        actorId: ORGANISER_1.id,
        action: 'EVENT_TEST_LOCKING',
      });
      const studentLocking = EventListResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/events`, {
            headers: { authorization: `Bearer ${studentToken}` },
          })
        ).json(),
      );
      expect(studentLocking.events.map((e) => e.id)).toEqual([event1.id]);
      expect(studentLocking.events[0]?.status).toBe('LOCKING');
    });
  });
});
