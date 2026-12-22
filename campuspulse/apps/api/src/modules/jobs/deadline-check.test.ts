import { randomUUID } from 'node:crypto';
import {
  DeadlineCheckJobResultSchema,
  type EventBatchSummary,
  type EventStatus,
  type PaymentStatus,
} from '@campuspulse/shared';
import type { Express } from 'express';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { signAccessToken } from '../auth/jwt.js';
import {
  buildBatchKey,
  createAutoOrderService,
  type AutoOrderRepository,
} from '../orders/auto-order.service.js';
import { createAdminJobsRouter } from './admin-jobs.router.js';
import {
  createDeadlineCheckService,
  MINIMUM_THRESHOLD_NOT_MET_REASON,
  type DeadlineCheckRepository,
} from './deadline-check.service.js';

const JWT_SECRET = 'campuspulse-jobs-test-secret-123456';
const ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const ORGANISER_ID = '22222222-2222-4222-8222-222222222222';
const STUDENT_ID = '33333333-3333-4333-8333-333333333333';
const EVENT_MET_ID = '44444444-4444-4444-8444-444444444444';
const EVENT_BELOW_ID = '55555555-5555-4555-8555-555555555555';
const EVENT_FUTURE_ID = '66666666-6666-4666-8666-666666666666';
const RESTAURANT_ID = '77777777-7777-4777-8777-777777777777';
const QUOTE_ID = '88888888-8888-4888-8888-888888888888';

const NOW = new Date('2027-02-15T14:00:00.000Z');
const PAST_DEADLINE = new Date('2027-02-15T13:30:00.000Z');
const FUTURE_DEADLINE = new Date('2027-02-15T16:00:00.000Z');
const VALID_QUOTE_UNTIL = new Date('2027-02-15T18:00:00.000Z');

interface SimEvent {
  id: string;
  status: EventStatus;
  selectionDeadline: Date;
  lockedCount: number;
  minThreshold: number;
  targetParticipants: number;
  budgetPerPerson: number;
  autoOrderEnabled: boolean;
  approvedMenuCount: number;
  batch: EventBatchSummary | null;
}

interface SimPayment {
  id: string;
  eventId: string;
  status: PaymentStatus;
  isSimulated: boolean;
  refundReason: string | null;
}

function createHarness() {
  const events = new Map<string, SimEvent>([
    [
      EVENT_MET_ID,
      {
        id: EVENT_MET_ID,
        status: 'LOCKING',
        selectionDeadline: PAST_DEADLINE,
        lockedCount: 105,
        minThreshold: 50,
        targetParticipants: 150,
        budgetPerPerson: 150,
        autoOrderEnabled: true,
        approvedMenuCount: 3,
        batch: null,
      },
    ],
    [
      EVENT_BELOW_ID,
      {
        id: EVENT_BELOW_ID,
        status: 'LOCKING',
        selectionDeadline: PAST_DEADLINE,
        lockedCount: 20,
        minThreshold: 50,
        targetParticipants: 150,
        budgetPerPerson: 150,
        autoOrderEnabled: true,
        approvedMenuCount: 3,
        batch: null,
      },
    ],
    [
      EVENT_FUTURE_ID,
      {
        id: EVENT_FUTURE_ID,
        status: 'LOCKING',
        selectionDeadline: FUTURE_DEADLINE,
        lockedCount: 10,
        minThreshold: 50,
        targetParticipants: 150,
        budgetPerPerson: 150,
        autoOrderEnabled: true,
        approvedMenuCount: 3,
        batch: null,
      },
    ],
  ]);

  const payments: SimPayment[] = [
    {
      id: randomUUID(),
      eventId: EVENT_BELOW_ID,
      status: 'SUCCESS',
      isSimulated: true,
      refundReason: null,
    },
    {
      id: randomUUID(),
      eventId: EVENT_BELOW_ID,
      status: 'SUCCESS',
      isSimulated: true,
      refundReason: null,
    },
    {
      id: randomUUID(),
      eventId: EVENT_BELOW_ID,
      status: 'PENDING',
      isSimulated: true,
      refundReason: null,
    },
    {
      id: randomUUID(),
      eventId: EVENT_BELOW_ID,
      status: 'FAILED',
      isSimulated: true,
      refundReason: null,
    },
    {
      id: randomUUID(),
      eventId: EVENT_MET_ID,
      status: 'SUCCESS',
      isSimulated: true,
      refundReason: null,
    },
  ];

  const autoOrderRepo: AutoOrderRepository = {
    async runInTransaction(fn) {
      return fn({
        async lockAndGetSnapshot(eventId) {
          const evt = events.get(eventId);
          if (!evt) return null;
          return {
            event: {
              id: evt.id,
              organiserId: ORGANISER_ID,
              name: 'HackNight 2027',
              venue: 'Main Auditorium',
              status: evt.status,
              deliveryTime: '20:45',
            },
            config: {
              targetParticipants: evt.targetParticipants,
              minThreshold: evt.minThreshold,
              budgetPerPerson: evt.budgetPerPerson,
              sponsorContribution: 0,
              autoOrderEnabled: evt.autoOrderEnabled,
            },
            lockedCount: evt.lockedCount,
            acceptedQuote: {
              id: QUOTE_ID,
              restaurantId: RESTAURANT_ID,
              validUntil: VALID_QUOTE_UNTIL,
              tierPrices: [
                { minParticipants: 1, pricePerMeal: 160 },
                { minParticipants: 50, pricePerMeal: 150 },
                { minParticipants: 100, pricePerMeal: 140 },
                { minParticipants: 150, pricePerMeal: 125 },
              ],
            },
            approvedMenuCount: evt.approvedMenuCount,
            existingBatch: evt.batch,
            existingOrderRef: null,
          };
        },
        async insertBatch(input) {
          const evt = events.get(input.eventId)!;
          const batch: EventBatchSummary = {
            id: randomUUID(),
            eventId: input.eventId,
            batchKey: input.batchKey,
            lockedCount: input.lockedCount,
            finalTierPrice: input.finalTierPrice,
            status: 'PLACED',
            placedAt: input.placedAt.toISOString(),
          };
          evt.batch = batch;
          return batch;
        },
        async transitionEventToOrderPlaced(input) {
          const evt = events.get(input.eventId)!;
          evt.status = input.to;
        },
      });
    },
    async recordOrder() {},
    async updateOrderStatus() {},
    async updateBatchStatus() {},
  };

  const autoOrderService = createAutoOrderService({
    repository: autoOrderRepo,
  });

  const deadlineRepo: DeadlineCheckRepository = {
    async findExpiredLockingEvents(now) {
      return [...events.values()]
        .filter(
          (e) =>
            e.status === 'LOCKING' &&
            e.selectionDeadline.getTime() <= now.getTime(),
        )
        .map((e) => ({
          eventId: e.id,
          lockedCount: e.lockedCount,
          minThreshold: e.minThreshold,
        }));
    },
    async closeBelowThresholdAndRefund(input) {
      const evt = events.get(input.eventId);
      if (!evt || evt.status !== 'LOCKING') {
        return { closed: false, alreadyClosed: true, refundedCount: 0 };
      }
      evt.status = 'CLOSED_BELOW_THRESHOLD';
      let refundedCount = 0;
      for (const p of payments) {
        if (p.eventId === input.eventId && p.status === 'SUCCESS') {
          p.status = 'REFUNDED';
          p.isSimulated = true;
          p.refundReason = input.reason;
          refundedCount += 1;
        }
      }
      return { closed: true, alreadyClosed: false, refundedCount };
    },
  };

  const service = createDeadlineCheckService({
    repository: deadlineRepo,
    autoOrderService,
  });

  return { service, events, payments };
}

async function withServer(
  app: Express,
  fn: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = app.listen(0);
  try {
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Expected TCP address');
    }
    await fn(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

describe('deadline-check job', () => {
  it('triggers batch at achieved tier when locked >= min, closes and refunds only SUCCESS payments when below min, and is idempotent', async () => {
    const h = createHarness();

    const first = await h.service.runDeadlineCheck(null, { now: NOW });
    expect(first.simulated).toBe(true);
    expect(first.processedCount).toBe(2);

    // Branch 1: locked 105 >= min 50 -> triggers batch at ₹140 tier
    const metOutcome = first.outcomes.find((o) => o.eventId === EVENT_MET_ID);
    expect(metOutcome).toMatchObject({
      action: 'BATCH_TRIGGERED',
      lockedCount: 105,
      minThreshold: 50,
      finalTierPrice: 140,
      batchKey: buildBatchKey(EVENT_MET_ID),
      refundedCount: 0,
    });
    expect(h.events.get(EVENT_MET_ID)?.status).toBe('ORDER_PLACED');
    expect(h.events.get(EVENT_MET_ID)?.batch?.finalTierPrice).toBe(140);

    // Branch 2: locked 20 < min 50 -> CLOSED_BELOW_THRESHOLD + simulated refunds for SUCCESS payments only
    const belowOutcome = first.outcomes.find(
      (o) => o.eventId === EVENT_BELOW_ID,
    );
    expect(belowOutcome).toMatchObject({
      action: 'CLOSED_BELOW_THRESHOLD',
      lockedCount: 20,
      minThreshold: 50,
      refundedCount: 2,
      refundReason: MINIMUM_THRESHOLD_NOT_MET_REASON,
    });
    expect(h.events.get(EVENT_BELOW_ID)?.status).toBe('CLOSED_BELOW_THRESHOLD');

    const belowPayments = h.payments.filter(
      (p) => p.eventId === EVENT_BELOW_ID,
    );
    expect(belowPayments.filter((p) => p.status === 'REFUNDED')).toHaveLength(
      2,
    );
    expect(
      belowPayments
        .filter((p) => p.status === 'REFUNDED')
        .every(
          (p) =>
            p.isSimulated &&
            p.refundReason === MINIMUM_THRESHOLD_NOT_MET_REASON,
        ),
    ).toBe(true);
    expect(belowPayments.filter((p) => p.status === 'PENDING')).toHaveLength(1);
    expect(belowPayments.filter((p) => p.status === 'FAILED')).toHaveLength(1);

    // Event with met threshold must NOT have its payments refunded
    expect(
      h.payments.filter((p) => p.eventId === EVENT_MET_ID)[0]?.status,
    ).toBe('SUCCESS');

    // Event whose deadline has not passed is untouched
    expect(h.events.get(EVENT_FUTURE_ID)?.status).toBe('LOCKING');

    // Second run is completely idempotent (0 events left in expired LOCKING)
    const second = await h.service.runDeadlineCheck(null, { now: NOW });
    expect(second.processedCount).toBe(0);
    expect(second.outcomes).toHaveLength(0);
  });

  it('exposes POST /admin/jobs/run-deadline-check restricted to ADMIN', async () => {
    const h = createHarness();
    const app = createApp({
      corsOrigin: 'http://localhost:5173',
      checkDb: async () => undefined,
      adminJobsRouter: createAdminJobsRouter({
        deadlineCheckService: h.service,
        jwtSecret: JWT_SECRET,
      }),
    });

    const adminToken = signAccessToken(
      { id: ADMIN_ID, email: 'admin@demo.edu', role: 'ADMIN' },
      JWT_SECRET,
    );
    const orgToken = signAccessToken(
      { id: ORGANISER_ID, email: 'org@demo.edu', role: 'ORGANISER' },
      JWT_SECRET,
    );
    const studentToken = signAccessToken(
      { id: STUDENT_ID, email: 'student@demo.edu', role: 'STUDENT' },
      JWT_SECRET,
    );

    await withServer(app, async (baseUrl) => {
      const noAuth = await fetch(`${baseUrl}/admin/jobs/run-deadline-check`, {
        method: 'POST',
      });
      expect(noAuth.status).toBe(401);

      const asStudent = await fetch(
        `${baseUrl}/admin/jobs/run-deadline-check`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${studentToken}` },
        },
      );
      expect(asStudent.status).toBe(403);

      const asOrg = await fetch(`${baseUrl}/admin/jobs/run-deadline-check`, {
        method: 'POST',
        headers: { authorization: `Bearer ${orgToken}` },
      });
      expect(asOrg.status).toBe(403);

      const asAdmin = await fetch(`${baseUrl}/admin/jobs/run-deadline-check`, {
        method: 'POST',
        headers: { authorization: `Bearer ${adminToken}` },
      });
      expect(asAdmin.status).toBe(200);
      const parsed = DeadlineCheckJobResultSchema.parse(await asAdmin.json());
      expect(parsed.simulated).toBe(true);
    });
  });
});
