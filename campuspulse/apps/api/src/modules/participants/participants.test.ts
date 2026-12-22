import { randomUUID } from 'node:crypto';
import {
  ApiErrorSchema,
  MyParticipantResponseSchema,
  SelectMealResponseSchema,
} from '@campuspulse/shared';
import type { Express } from 'express';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { signAccessToken } from '../auth/jwt.js';
import type {
  EventsRepository,
  EventWithDetails,
} from '../events/events.repository.js';
import { computeMealAllowanceBreakdown } from './allowance.js';
import type {
  ParticipantRecord,
  ParticipantsRepository,
} from './participants.repository.js';
import {
  createEventParticipantsRouter,
  createParticipantsRouter,
} from './participants.router.js';
import { createParticipantsService } from './participants.service.js';

const TEST_JWT_SECRET = 'campuspulse-participants-test-secret';
const EVENT_ID = '11111111-1111-4111-8111-111111111111';
const PANEER_THALI_ID = 'aaaa0001-1111-4111-8111-111111111111';
const PANEER_BIRYANI_ID = 'aaaa0002-1111-4111-8111-111111111111';
const UNAPPROVED_MEAL_ID = 'bbbb0001-2222-4222-8222-222222222222';

const STUDENT_1 = {
  id: '22222222-2222-4222-8222-222222222222',
  email: 's1@campuspulse.demo',
  role: 'STUDENT' as const,
};

const STUDENT_2 = {
  id: '33333333-3333-4333-8333-333333333333',
  email: 's2@campuspulse.demo',
  role: 'STUDENT' as const,
};

function createTestSetup(deadline: Date) {
  const details: EventWithDetails = {
    event: {
      id: EVENT_ID,
      organiserId: '99999999-9999-4999-8999-999999999999',
      name: 'HackNight 2027',
      venue: 'College Auditorium',
      eventDate: new Date('2030-02-15T15:15:00.000Z'),
      status: 'LOCKING',
      shareToken: 'hacknight-share-token-abc',
      lockedCount: 0,
      targetParticipants: 150,
      minThreshold: 50,
      createdAt: new Date(),
    },
    config: {
      eventId: EVENT_ID,
      budgetPerPerson: 150,
      expectedParticipants: 150,
      targetParticipants: 150,
      minThreshold: 50,
      selectionDeadline: deadline,
      autoOrderEnabled: true,
      vegNonvegSplit: { veg: 90, nonVeg: 60 },
      deliveryTime: '20:45',
      sponsorContribution: 0,
    },
    mealSlots: [
      {
        id: randomUUID(),
        eventId: EVENT_ID,
        slot: 'DINNER',
        deliveryTime: '20:45',
      },
    ],
  };

  const approvedMeals = new Map<string, number>([
    [PANEER_THALI_ID, 140],
    [PANEER_BIRYANI_ID, 170],
  ]);

  const participantsStore = new Map<string, ParticipantRecord>();

  const eventsRepository: EventsRepository = {
    async create() {
      throw new Error('Not used');
    },
    async findByIdWithDetails(id) {
      return id === EVENT_ID ? details : null;
    },
    async findByShareTokenWithDetails() {
      return null;
    },
    async listByOrganiser() {
      return [];
    },
    async listByStatus() {
      return [];
    },
    async listNonDraft() {
      return [];
    },
    async listAll() {
      return [];
    },
    async publish() {
      throw new Error('Not used');
    },
    async transitionStatus() {
      throw new Error('Not used');
    },
  };

  const participantsRepository: ParticipantsRepository = {
    async findById(id) {
      return participantsStore.get(id) ?? null;
    },
    async findByEventAndUser(eventId, userId) {
      for (const p of participantsStore.values()) {
        if (p.eventId === eventId && p.userId === userId) return p;
      }
      return null;
    },
    async registerIfMissing(eventId, userId) {
      for (const p of participantsStore.values()) {
        if (p.eventId === eventId && p.userId === userId) return p;
      }
      const created: ParticipantRecord = {
        id: randomUUID(),
        eventId,
        userId,
        mealId: null,
        status: 'REGISTERED',
      };
      participantsStore.set(created.id, created);
      return created;
    },
    async findApprovedMeal(eventId, mealId) {
      if (eventId !== EVENT_ID) return null;
      const price = approvedMeals.get(mealId);
      return price !== undefined ? { mealId, price } : null;
    },
    async selectMeal(input) {
      const existing = participantsStore.get(input.participantId);
      if (!existing) throw new Error('Participant missing');
      const updated: ParticipantRecord = {
        ...existing,
        mealId: input.mealId,
        status: 'SELECTED',
      };
      participantsStore.set(updated.id, updated);
      return updated;
    },
  };

  const participantsService = createParticipantsService({
    participantsRepository,
    eventsRepository,
  });

  const app = createApp({
    corsOrigin: 'http://localhost:5173',
    checkDb: async () => undefined,
    eventParticipantsRouter: createEventParticipantsRouter({
      participantsService,
      jwtSecret: TEST_JWT_SECRET,
    }),
    participantsRouter: createParticipantsRouter({
      participantsService,
      jwtSecret: TEST_JWT_SECRET,
    }),
  });

  return { app, participantsStore };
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

describe('allowance breakdown math', () => {
  it('marks meals <= allowance as Included (₹0 due) and computes upgrade delta', () => {
    expect(computeMealAllowanceBreakdown(140, 150)).toEqual({
      mealPrice: 140,
      allowance: 150,
      upgradeAmount: 0,
      isIncluded: true,
      amountDue: 0,
    });
    expect(computeMealAllowanceBreakdown(150, 150)).toEqual({
      mealPrice: 150,
      allowance: 150,
      upgradeAmount: 0,
      isIncluded: true,
      amountDue: 0,
    });
    expect(computeMealAllowanceBreakdown(170, 150)).toEqual({
      mealPrice: 170,
      allowance: 150,
      upgradeAmount: 20,
      isIncluded: false,
      amountDue: 20,
    });
  });

  it('charges full base price when allowance is 0 (participant-funded model)', () => {
    expect(computeMealAllowanceBreakdown(140, 0)).toEqual({
      mealPrice: 140,
      allowance: 0,
      upgradeAmount: 140,
      isIncluded: false,
      amountDue: 140,
    });
  });
});

describe('participants meal selection endpoints', () => {
  it('creates participant as REGISTERED if new, sets SELECTED, computes upgrade, and prevents cross-user access', async () => {
    const { app, participantsStore } = createTestSetup(
      new Date('2030-02-15T13:30:00.000Z'),
    );
    const s1Token = signAccessToken(STUDENT_1, TEST_JWT_SECRET);
    const s2Token = signAccessToken(STUDENT_2, TEST_JWT_SECRET);

    await withServer(app, async (baseUrl) => {
      // Passing eventId directly creates REGISTERED participant and marks SELECTED
      const firstRes = await fetch(
        `${baseUrl}/participants/${EVENT_ID}/select-meal`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${s1Token}`,
          },
          body: JSON.stringify({ mealId: PANEER_THALI_ID }),
        },
      );
      expect(firstRes.status).toBe(200);
      const first = SelectMealResponseSchema.parse(await firstRes.json());
      expect(first.participant.status).toBe('SELECTED');
      expect(first.isIncluded).toBe(true);
      expect(first.amountDue).toBe(0);

      // Switching meal by participant ID updates to upgrade meal (₹170 vs ₹150 = ₹20)
      const secondRes = await fetch(
        `${baseUrl}/participants/${first.participant.id}/select-meal`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${s1Token}`,
          },
          body: JSON.stringify({ mealId: PANEER_BIRYANI_ID }),
        },
      );
      expect(secondRes.status).toBe(200);
      const second = SelectMealResponseSchema.parse(await secondRes.json());
      expect(second.isIncluded).toBe(false);
      expect(second.upgradeAmount).toBe(20);
      expect(second.amountDue).toBe(20);

      // GET my-participant returns current state + server-computed breakdown
      const meRes = await fetch(
        `${baseUrl}/events/${EVENT_ID}/my-participant`,
        {
          headers: { authorization: `Bearer ${s1Token}` },
        },
      );
      expect(meRes.status).toBe(200);
      const me = MyParticipantResponseSchema.parse(await meRes.json());
      expect(me.participant?.mealId).toBe(PANEER_BIRYANI_ID);
      expect(me.breakdown?.amountDue).toBe(20);

      // Student 2 cannot modify Student 1's participant
      const forbiddenRes = await fetch(
        `${baseUrl}/participants/${first.participant.id}/select-meal`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${s2Token}`,
          },
          body: JSON.stringify({ mealId: PANEER_THALI_ID }),
        },
      );
      expect(forbiddenRes.status).toBe(403);

      // Unapproved meal rejected with 400
      const unapprovedRes = await fetch(
        `${baseUrl}/participants/${first.participant.id}/select-meal`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${s1Token}`,
          },
          body: JSON.stringify({ mealId: UNAPPROVED_MEAL_ID }),
        },
      );
      expect(unapprovedRes.status).toBe(400);

      // Changing meal after LOCKED rejected with 409
      const stored = participantsStore.get(first.participant.id)!;
      participantsStore.set(stored.id, { ...stored, status: 'LOCKED' });
      const lockedRes = await fetch(
        `${baseUrl}/participants/${first.participant.id}/select-meal`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${s1Token}`,
          },
          body: JSON.stringify({ mealId: PANEER_THALI_ID }),
        },
      );
      expect(lockedRes.status).toBe(409);
      expect(ApiErrorSchema.parse(await lockedRes.json()).error.code).toBe(
        'INVALID_PARTICIPANT_STATE',
      );
    });
  });

  it('blocks meal selection after the selection deadline with 409 DEADLINE_PASSED', async () => {
    const { app } = createTestSetup(new Date('2020-01-01T00:00:00.000Z'));
    const s1Token = signAccessToken(STUDENT_1, TEST_JWT_SECRET);

    await withServer(app, async (baseUrl) => {
      const res = await fetch(
        `${baseUrl}/participants/${EVENT_ID}/select-meal`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${s1Token}`,
          },
          body: JSON.stringify({ mealId: PANEER_THALI_ID }),
        },
      );

      expect(res.status).toBe(409);
      expect(ApiErrorSchema.parse(await res.json()).error.code).toBe(
        'DEADLINE_PASSED',
      );
    });
  });
});
