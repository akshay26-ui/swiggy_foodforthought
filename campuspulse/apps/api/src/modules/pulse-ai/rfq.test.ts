import { randomUUID } from 'node:crypto';
import {
  ApiErrorSchema,
  ApproveQuoteResponseSchema,
  EventDetailResponseSchema,
  EventMenuResponseSchema,
  GetQuotesResponseSchema,
  NegotiateEventResponseSchema,
  RecommendationResponseSchema,
  RfqResponseSchema,
  SIMULATED_VENDOR_LABEL,
  type MenuMealItem,
} from '@campuspulse/shared';
import type { Express } from 'express';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import type { SeededRestaurantInfo } from '../../integrations/vendor-sim/index.js';
import { signAccessToken } from '../auth/jwt.js';
import type {
  CreateEventRecordInput,
  EventRecord,
  EventsRepository,
  EventWithDetails,
} from '../events/events.repository.js';
import { createEventsRouter } from '../events/events.router.js';
import { createEventsService } from '../events/events.service.js';
import { createPulseAiRouter } from './pulse-ai.router.js';
import type {
  QuotesRepository,
  StoredQuoteRecord,
} from './quotes.repository.js';
import type { RfqRepository, StoredRfqRecord } from './rfq.repository.js';
import { createRfqService } from './rfq.service.js';

const TEST_JWT_SECRET = 'campuspulse-rfq-test-secret-123456';

const ORGANISER = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'org@campuspulse.demo',
  role: 'ORGANISER' as const,
};

const OTHER_ORGANISER = {
  id: '22222222-2222-4222-8222-222222222222',
  email: 'other@campuspulse.demo',
  role: 'ORGANISER' as const,
};

const STUDENT = {
  id: '33333333-3333-4333-8333-333333333333',
  email: 'student@campuspulse.demo',
  role: 'STUDENT' as const,
};

const DEMO_RESTAURANTS: SeededRestaurantInfo[] = [
  {
    id: 'aaaa1111-1111-4111-8111-111111111111',
    name: 'Spice Courtyard',
    rating: '4.50',
    capacity: 250,
  },
  {
    id: 'bbbb2222-2222-4222-8222-222222222222',
    name: 'Campus Tandoor House',
    rating: '4.30',
    capacity: 200,
  },
  {
    id: 'cccc3333-3333-4333-8333-333333333333',
    name: 'South Express Kitchen',
    rating: '4.60',
    capacity: 180,
  },
];

const MEAL_PANEER_THALI_ID = 'aaaa0001-1111-4111-8111-111111111111';
const MEAL_DOSA_COMBO_ID = 'aaaa0002-1111-4111-8111-111111111111';
const OTHER_REST_MEAL_ID = 'bbbb0001-2222-4222-8222-222222222222';

const DEMO_MEALS: MenuMealItem[] = [
  {
    mealId: MEAL_PANEER_THALI_ID,
    restaurantId: DEMO_RESTAURANTS[0]!.id,
    name: 'Paneer Thali',
    description: 'Full thali',
    price: 140,
    isVeg: true,
    portion: 'Regular',
    approved: false,
  },
  {
    mealId: MEAL_DOSA_COMBO_ID,
    restaurantId: DEMO_RESTAURANTS[0]!.id,
    name: 'Masala Dosa Combo',
    description: 'Crispy dosa combo',
    price: 130,
    isVeg: true,
    portion: 'Combo',
    approved: false,
  },
  {
    mealId: OTHER_REST_MEAL_ID,
    restaurantId: DEMO_RESTAURANTS[1]!.id,
    name: 'Dal Makhani Combo',
    description: 'Other restaurant dish',
    price: 135,
    isVeg: true,
    portion: 'Regular',
    approved: false,
  },
];

function createTestApp(): {
  app: Express;
  rfqStore: Map<string, StoredRfqRecord>;
  quoteStore: Map<string, StoredQuoteRecord[]>;
  auditLogStore: Array<{ action: string; entityId: string; actorId: string }>;
} {
  const eventStore = new Map<string, EventWithDetails>();
  const rfqStore = new Map<string, StoredRfqRecord>();
  const quoteStore = new Map<string, StoredQuoteRecord[]>();
  const menuStore = new Map<string, string[]>();
  const auditLogStore: Array<{
    action: string;
    entityId: string;
    actorId: string;
  }> = [];

  const eventsRepository: EventsRepository = {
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
      eventStore.set(id, details);
      return details;
    },
    async findByIdWithDetails(id: string) {
      return eventStore.get(id) ?? null;
    },
    async findByShareTokenWithDetails(shareToken: string) {
      for (const entry of eventStore.values()) {
        if (entry.event.shareToken === shareToken) return entry;
      }
      return null;
    },
    async listByOrganiser(organiserId: string) {
      return [...eventStore.values()]
        .filter((e) => e.event.organiserId === organiserId)
        .map((e) => e.event);
    },
    async listByStatus(status) {
      return [...eventStore.values()]
        .filter((e) => e.event.status === status)
        .map((e) => e.event);
    },
    async listNonDraft() {
      return [...eventStore.values()]
        .filter((e) => e.event.status !== 'DRAFT')
        .map((e) => e.event);
    },
    async listAll() {
      return [...eventStore.values()].map((e) => e.event);
    },
    async publish({ eventId, shareToken }) {
      const existing = eventStore.get(eventId);
      if (!existing) throw new Error('Event not found');
      const updated: EventRecord = {
        ...existing.event,
        status: 'OPEN',
        shareToken,
      };
      eventStore.set(eventId, { ...existing, event: updated });
      return updated;
    },
    async transitionStatus({ eventId, to }) {
      const existing = eventStore.get(eventId);
      if (!existing) throw new Error('Event not found');
      const updated: EventRecord = { ...existing.event, status: to };
      eventStore.set(eventId, { ...existing, event: updated });
      return updated;
    },
  };

  const rfqRepository: RfqRepository = {
    async upsertByEventId(eventId, payload) {
      const existing = rfqStore.get(eventId);
      const now = new Date();
      const record: StoredRfqRecord = existing
        ? { ...existing, payload, isSimulated: true, updatedAt: now }
        : {
            id: randomUUID(),
            eventId,
            payload,
            isSimulated: true,
            createdAt: now,
            updatedAt: now,
          };
      rfqStore.set(eventId, record);
      return record;
    },
    async findByEventId(eventId) {
      return rfqStore.get(eventId) ?? null;
    },
  };

  const quotesRepository: QuotesRepository = {
    async listRestaurants(limit = 5) {
      return DEMO_RESTAURANTS.slice(0, limit);
    },
    async listRestaurantMetadata(restaurantIds) {
      const map = new Map();
      for (const rest of DEMO_RESTAURANTS) {
        if (!restaurantIds.includes(rest.id)) continue;
        map.set(rest.id, {
          id: rest.id,
          rating: rest.rating ? Number.parseFloat(rest.rating) : null,
          capacity: rest.capacity,
          vegMealCount: 3,
          nonVegMealCount: 2,
        });
      }
      return map;
    },
    async replaceEventQuotes(eventId, bids) {
      const stored: StoredQuoteRecord[] = bids.map((bid) => ({
        id: randomUUID(),
        eventId,
        restaurantId: bid.restaurantId,
        restaurantName: bid.restaurantName,
        status: bid.status,
        tierPrices: bid.tierPrices,
        validUntil: bid.validUntil,
        score: bid.score,
        details: bid.details,
        isSimulated: true,
        createdAt: new Date(),
      }));
      quoteStore.set(eventId, stored);
      return stored;
    },
    async listByEventId(eventId) {
      return quoteStore.get(eventId) ?? [];
    },
    async findQuoteById(eventId, quoteId) {
      const list = quoteStore.get(eventId) ?? [];
      return list.find((q) => q.id === quoteId) ?? null;
    },
    async findRestaurantMealIds(restaurantId, mealIds) {
      return DEMO_MEALS.filter(
        (m) => m.restaurantId === restaurantId && mealIds.includes(m.mealId),
      ).map((m) => m.mealId);
    },
    async approveQuoteTransaction(input) {
      const list = quoteStore.get(input.eventId) ?? [];
      let accepted: StoredQuoteRecord | undefined;
      const updatedList = list.map((q) => {
        if (q.id === input.quoteId) {
          accepted = { ...q, status: 'ACCEPTED' };
          return accepted;
        }
        return { ...q, status: 'REJECTED' as const };
      });
      quoteStore.set(input.eventId, updatedList);
      menuStore.set(input.eventId, [...input.approvedMealIds]);

      const evt = eventStore.get(input.eventId);
      if (evt) {
        eventStore.set(input.eventId, {
          ...evt,
          event: { ...evt.event, status: 'LOCKING' },
        });
      }

      auditLogStore.push({
        action: 'QUOTE_APPROVED',
        entityId: input.eventId,
        actorId: input.actorId,
      });

      if (!accepted) throw new Error('Quote missing');
      return accepted;
    },
    async listApprovedMenu(eventId) {
      const mealIds = menuStore.get(eventId) ?? [];
      return DEMO_MEALS.filter((m) => mealIds.includes(m.mealId)).map((m) => ({
        ...m,
        approved: true,
      }));
    },
    async listMealsByRestaurant(restaurantId) {
      return DEMO_MEALS.filter((m) => m.restaurantId === restaurantId);
    },
  };

  const rfqService = createRfqService({
    rfqRepository,
    quotesRepository,
    eventsRepository,
  });
  const eventsService = createEventsService({
    repository: eventsRepository,
    onEventPublished: async (eventId) => {
      await rfqService.generateForEvent(eventId);
    },
  });

  const app = createApp({
    corsOrigin: 'http://localhost:5173',
    checkDb: async () => undefined,
    eventsRouter: createEventsRouter({
      eventsService,
      jwtSecret: TEST_JWT_SECRET,
    }),
    pulseAiRouter: createPulseAiRouter({
      rfqService,
      jwtSecret: TEST_JWT_SECRET,
    }),
  });

  return { app, rfqStore, quoteStore, auditLogStore };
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

const HACKNIGHT_BODY = {
  name: 'HackNight 2027',
  venue: 'College Auditorium',
  eventDate: '2027-02-15T15:15:00.000Z',
  budgetPerPerson: 150,
  expectedParticipants: 150,
  targetParticipants: 150,
  minThreshold: 50,
  selectionDeadline: '2027-02-15T13:30:00.000Z',
  autoOrderEnabled: true,
  vegNonvegSplit: { veg: 90, nonVeg: 60 },
  deliveryTime: '20:45',
  sponsorContribution: 0,
  mealSlot: 'DINNER',
};

describe('PulseAI RFQ & simulated vendor quotes routes', () => {
  it('generates and stores structured RFQ on event publish and returns simulated: true from GET /events/:id/rfq', async () => {
    const { app, rfqStore } = createTestApp();
    const orgToken = signAccessToken(ORGANISER, TEST_JWT_SECRET);

    await withServer(app, async (baseUrl) => {
      const created = EventDetailResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/events`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${orgToken}`,
            },
            body: JSON.stringify(HACKNIGHT_BODY),
          })
        ).json(),
      );

      const missingRes = await fetch(`${baseUrl}/events/${created.id}/rfq`, {
        headers: { authorization: `Bearer ${orgToken}` },
      });
      expect(missingRes.status).toBe(404);
      expect(ApiErrorSchema.parse(await missingRes.json()).error.code).toBe(
        'RFQ_NOT_FOUND',
      );

      const badNeg = await fetch(`${baseUrl}/events/${created.id}/negotiate`, {
        method: 'POST',
        headers: { authorization: `Bearer ${orgToken}` },
      });
      expect(badNeg.status).toBe(409);
      expect(ApiErrorSchema.parse(await badNeg.json()).error.code).toBe(
        'INVALID_TRANSITION',
      );

      const pubRes = await fetch(`${baseUrl}/events/${created.id}/publish`, {
        method: 'POST',
        headers: { authorization: `Bearer ${orgToken}` },
      });
      expect(pubRes.status).toBe(200);

      const rfqRes = await fetch(`${baseUrl}/events/${created.id}/rfq`, {
        headers: { authorization: `Bearer ${orgToken}` },
      });
      expect(rfqRes.status).toBe(200);
      const parsed = RfqResponseSchema.parse(await rfqRes.json());
      expect(parsed.simulated).toBe(true);
      expect(parsed.rfq.isSimulated).toBe(true);
      expect(parsed.rfq.payload).toEqual({
        eventName: 'HackNight 2027',
        targetParticipants: 150,
        budgetCeiling: 150,
        mealSlot: 'DINNER',
        deliveryTime: '20:45',
        menuChoices: 3,
        vegSplit: { veg: 90, nonVeg: 60 },
        packaging: 'sealed individual',
        receivingPoint: 'College Auditorium',
        quoteValidityHours: 24,
      });
      expect(rfqStore.size).toBe(1);
    });
  });

  it('runs vendor simulation on POST /events/:id/negotiate, stores quotes without duplicating, and serves GET /events/:id/quotes', async () => {
    const { app, rfqStore, quoteStore } = createTestApp();
    const orgToken = signAccessToken(ORGANISER, TEST_JWT_SECRET);
    const otherOrgToken = signAccessToken(OTHER_ORGANISER, TEST_JWT_SECRET);
    const studentToken = signAccessToken(STUDENT, TEST_JWT_SECRET);

    await withServer(app, async (baseUrl) => {
      const created = EventDetailResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/events`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${orgToken}`,
            },
            body: JSON.stringify(HACKNIGHT_BODY),
          })
        ).json(),
      );

      await fetch(`${baseUrl}/events/${created.id}/publish`, {
        method: 'POST',
        headers: { authorization: `Bearer ${orgToken}` },
      });

      const studentAttempt = await fetch(
        `${baseUrl}/events/${created.id}/negotiate`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${studentToken}` },
        },
      );
      expect(studentAttempt.status).toBe(403);

      const otherOrgAttempt = await fetch(
        `${baseUrl}/events/${created.id}/negotiate`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${otherOrgToken}` },
        },
      );
      expect(otherOrgAttempt.status).toBe(403);

      const firstNeg = await fetch(
        `${baseUrl}/events/${created.id}/negotiate`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${orgToken}` },
        },
      );
      expect(firstNeg.status).toBe(200);
      const parsed1 = NegotiateEventResponseSchema.parse(await firstNeg.json());
      expect(parsed1.simulated).toBe(true);
      expect(parsed1.eventStatus).toBe('NEGOTIATING');
      expect(parsed1.quotes).toHaveLength(3);
      for (const quote of parsed1.quotes) {
        expect(quote.isSimulated).toBe(true);
        expect(quote.label).toBe(SIMULATED_VENDOR_LABEL);
      }
      expect(parsed1.quotes[2]?.status).toBe('COUNTERED');
      expect(parsed1.quotes[2]?.details?.counterOffer?.revisedPrice).toBe(135);

      const secondNeg = await fetch(
        `${baseUrl}/events/${created.id}/negotiate`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${orgToken}` },
        },
      );
      expect(secondNeg.status).toBe(200);
      const parsed2 = NegotiateEventResponseSchema.parse(
        await secondNeg.json(),
      );
      expect(parsed2.rfq.id).toBe(parsed1.rfq.id);
      expect(rfqStore.size).toBe(1);
      expect(quoteStore.get(created.id)).toHaveLength(3);

      const quotesRes = await fetch(`${baseUrl}/events/${created.id}/quotes`, {
        headers: { authorization: `Bearer ${orgToken}` },
      });
      expect(quotesRes.status).toBe(200);
      const quotesPayload = GetQuotesResponseSchema.parse(
        await quotesRes.json(),
      );
      expect(quotesPayload.simulated).toBe(true);
      expect(quotesPayload.quotes).toHaveLength(3);

      const recRes = await fetch(
        `${baseUrl}/events/${created.id}/recommendation`,
        {
          headers: { authorization: `Bearer ${orgToken}` },
        },
      );
      expect(recRes.status).toBe(200);
      const rec = RecommendationResponseSchema.parse(await recRes.json());
      expect(rec.simulated).toBe(true);
      expect(rec.source).toBe('deterministic-fallback');
      expect(rec.recommendedRestaurant).toBe('Spice Courtyard');
      expect(rec.estimatedPrice).toBe(125);
      expect(rec.recommendedTier).toBe(150);
      expect(rec.reasons).toHaveLength(3);
      expect(rec.rankedQuotes).toHaveLength(3);
    });
  });

  it('approves a valid quote (NEGOTIATING → LOCKING), records audit log, serves approved menu, and rejects invalid approvals', async () => {
    const { app, quoteStore, auditLogStore } = createTestApp();
    const orgToken = signAccessToken(ORGANISER, TEST_JWT_SECRET);
    const studentToken = signAccessToken(STUDENT, TEST_JWT_SECRET);

    await withServer(app, async (baseUrl) => {
      const created = EventDetailResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/events`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${orgToken}`,
            },
            body: JSON.stringify(HACKNIGHT_BODY),
          })
        ).json(),
      );

      await fetch(`${baseUrl}/events/${created.id}/publish`, {
        method: 'POST',
        headers: { authorization: `Bearer ${orgToken}` },
      });

      // Cannot approve while still OPEN (not NEGOTIATING) → 409
      const notNegotiating = await fetch(
        `${baseUrl}/events/${created.id}/approve-quote`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${orgToken}`,
          },
          body: JSON.stringify({
            quoteId: '11111111-1111-4111-8111-111111111111',
            approvedMealIds: [MEAL_PANEER_THALI_ID],
          }),
        },
      );
      expect(notNegotiating.status).toBe(409);
      expect(ApiErrorSchema.parse(await notNegotiating.json()).error.code).toBe(
        'INVALID_TRANSITION',
      );

      // Negotiate → generates quotes and sets event NEGOTIATING
      const negPayload = NegotiateEventResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/events/${created.id}/negotiate`, {
            method: 'POST',
            headers: { authorization: `Bearer ${orgToken}` },
          })
        ).json(),
      );
      const quoteA = negPayload.quotes[0]!;

      // Student forbidden from approving → 403
      const studentApprove = await fetch(
        `${baseUrl}/events/${created.id}/approve-quote`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${studentToken}`,
          },
          body: JSON.stringify({
            quoteId: quoteA.id,
            approvedMealIds: [MEAL_PANEER_THALI_ID],
          }),
        },
      );
      expect(studentApprove.status).toBe(403);

      // Meal from another restaurant rejected → 400
      const wrongMeal = await fetch(
        `${baseUrl}/events/${created.id}/approve-quote`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${orgToken}`,
          },
          body: JSON.stringify({
            quoteId: quoteA.id,
            approvedMealIds: [OTHER_REST_MEAL_ID],
          }),
        },
      );
      expect(wrongMeal.status).toBe(400);
      expect(ApiErrorSchema.parse(await wrongMeal.json()).error.code).toBe(
        'INVALID_MEAL_SELECTION',
      );

      // Expired quote rejected → 409 QUOTE_EXPIRED
      const storedList = quoteStore.get(created.id) ?? [];
      quoteStore.set(
        created.id,
        storedList.map((q) =>
          q.id === quoteA.id
            ? { ...q, validUntil: new Date('2020-01-01T00:00:00.000Z') }
            : q,
        ),
      );
      const expiredRes = await fetch(
        `${baseUrl}/events/${created.id}/approve-quote`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${orgToken}`,
          },
          body: JSON.stringify({
            quoteId: quoteA.id,
            approvedMealIds: [MEAL_PANEER_THALI_ID],
          }),
        },
      );
      expect(expiredRes.status).toBe(409);
      expect(ApiErrorSchema.parse(await expiredRes.json()).error.code).toBe(
        'QUOTE_EXPIRED',
      );

      // Restore valid expiry and approve
      quoteStore.set(
        created.id,
        storedList.map((q) =>
          q.id === quoteA.id
            ? { ...q, validUntil: new Date('2030-01-01T00:00:00.000Z') }
            : q,
        ),
      );
      const approveRes = await fetch(
        `${baseUrl}/events/${created.id}/approve-quote`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${orgToken}`,
          },
          body: JSON.stringify({
            quoteId: quoteA.id,
            approvedMealIds: [MEAL_PANEER_THALI_ID, MEAL_DOSA_COMBO_ID],
          }),
        },
      );
      expect(approveRes.status).toBe(200);
      const approved = ApproveQuoteResponseSchema.parse(
        await approveRes.json(),
      );
      expect(approved.eventStatus).toBe('LOCKING');
      expect(approved.approvedQuote.status).toBe('ACCEPTED');
      expect(auditLogStore).toContainEqual({
        action: 'QUOTE_APPROVED',
        entityId: created.id,
        actorId: ORGANISER.id,
      });

      // GET /events/:id/menu returns approved meals with prices
      const menuRes = await fetch(`${baseUrl}/events/${created.id}/menu`, {
        headers: { authorization: `Bearer ${studentToken}` },
      });
      expect(menuRes.status).toBe(200);
      const menu = EventMenuResponseSchema.parse(await menuRes.json());
      expect(menu.items).toHaveLength(2);
      expect(menu.items.every((item) => item.approved)).toBe(true);
      expect(menu.items.map((item) => item.name)).toEqual([
        'Paneer Thali',
        'Masala Dosa Combo',
      ]);
      expect(menu.items.map((item) => item.price)).toEqual([140, 130]);
    });
  });
});
