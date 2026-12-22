import { randomUUID } from 'node:crypto';
import {
  ApiErrorSchema,
  AutoOrderTriggerResponseSchema,
  type BatchStatus,
  type EventBatchSummary,
  type EventStatus,
  type LiveBatchUpdate,
  type SimulatedDeliveryStatus,
} from '@campuspulse/shared';
import type { Express } from 'express';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import type { SwiggyOrderAdapter } from '../../integrations/swiggy/swiggy-adapter.js';
import { createDomainEventBus } from '../../utils/event-bus.js';
import { signAccessToken } from '../auth/jwt.js';
import {
  buildBatchKey,
  createAutoOrderService,
  type AutoOrderRepository,
  type AutoOrderSnapshot,
} from './auto-order.service.js';
import { createOrdersRouter } from './orders.router.js';

const JWT_SECRET = 'campuspulse-auto-order-test-secret-1234';
const EVENT_ID = '11111111-1111-4111-8111-111111111111';
const ORGANISER_ID = '22222222-2222-4222-8222-222222222222';
const OTHER_ORGANISER_ID = '33333333-3333-4333-8333-333333333333';
const STUDENT_ID = '44444444-4444-4444-8444-444444444444';
const RESTAURANT_ID = '55555555-5555-4555-8555-555555555555';
const QUOTE_ID = '66666666-6666-4666-8666-666666666666';

const NOW = new Date('2027-02-15T12:00:00.000Z');
const FUTURE_VALID = new Date('2027-02-15T18:00:00.000Z');
const PAST_EXPIRED = new Date('2027-02-15T10:00:00.000Z');

function createHarness(overrides?: {
  status?: EventStatus;
  lockedCount?: number;
  targetParticipants?: number;
  budgetPerPerson?: number;
  autoOrderEnabled?: boolean;
  approvedMenuCount?: number;
  acceptedQuote?: AutoOrderSnapshot['acceptedQuote'] | null;
  existingBatch?: EventBatchSummary | null;
  throwUniqueOnInsert?: boolean;
}) {
  const timeline: string[] = [];
  let currentStatus: EventStatus = overrides?.status ?? 'LOCKING';
  let existingBatch: EventBatchSummary | null =
    overrides?.existingBatch ?? null;
  let existingOrderRef: string | null = null;
  const recordedOrders: Array<{
    batchId: string;
    restaurantId: string;
    externalRef: string;
    status: string;
    isSimulated: true;
  }> = [];
  const batchUpdates: LiveBatchUpdate[] = [];
  const adapterCalls: Array<{
    eventId: string;
    batchKey: string;
    lockedCount: number;
    unitPrice: number;
    totalBatchPrice: number;
  }> = [];
  let triggerNextDeliveryStatus:
    ((status: SimulatedDeliveryStatus) => Promise<void>) | null = null;
  let throwUnique = overrides?.throwUniqueOnInsert ?? false;

  const repository: AutoOrderRepository = {
    async runInTransaction(fn) {
      timeline.push('tx:begin');
      const result = await fn({
        async lockAndGetSnapshot(eventId): Promise<AutoOrderSnapshot | null> {
          if (eventId !== EVENT_ID) return null;
          timeline.push('tx:lock-event-for-update');
          return {
            event: {
              id: EVENT_ID,
              organiserId: ORGANISER_ID,
              name: 'HackNight 2027',
              venue: 'Main Auditorium',
              status: currentStatus,
              deliveryTime: '20:45',
            },
            config: {
              targetParticipants: overrides?.targetParticipants ?? 150,
              minThreshold: 50,
              budgetPerPerson: overrides?.budgetPerPerson ?? 150,
              sponsorContribution: 0,
              autoOrderEnabled: overrides?.autoOrderEnabled ?? true,
            },
            lockedCount: overrides?.lockedCount ?? 150,
            acceptedQuote:
              overrides && 'acceptedQuote' in overrides
                ? (overrides.acceptedQuote ?? null)
                : {
                    id: QUOTE_ID,
                    restaurantId: RESTAURANT_ID,
                    validUntil: FUTURE_VALID,
                    tierPrices: [
                      { minParticipants: 1, pricePerMeal: 160 },
                      { minParticipants: 50, pricePerMeal: 150 },
                      { minParticipants: 100, pricePerMeal: 140 },
                      { minParticipants: 150, pricePerMeal: 125 },
                    ],
                  },
            approvedMenuCount: overrides?.approvedMenuCount ?? 3,
            existingBatch,
            existingOrderRef,
          };
        },
        async insertBatch(input): Promise<EventBatchSummary> {
          if (throwUnique) {
            throwUnique = false;
            existingBatch = {
              id: randomUUID(),
              eventId: input.eventId,
              batchKey: input.batchKey,
              lockedCount: input.lockedCount,
              finalTierPrice: input.finalTierPrice,
              status: 'PLACED',
              placedAt: input.placedAt.toISOString(),
            };
            const err = Object.assign(new Error('duplicate key value'), {
              code: '23505',
            });
            throw err;
          }
          timeline.push('tx:insert-batch');
          existingBatch = {
            id: randomUUID(),
            eventId: input.eventId,
            batchKey: input.batchKey,
            lockedCount: input.lockedCount,
            finalTierPrice: input.finalTierPrice,
            status: 'PLACED',
            placedAt: input.placedAt.toISOString(),
          };
          return existingBatch;
        },
        async transitionEventToOrderPlaced(input): Promise<void> {
          timeline.push(
            `tx:transition:${input.from}->${input.via}->${input.to}`,
          );
          currentStatus = input.to;
        },
      });
      timeline.push('tx:commit');
      return result;
    },
    async recordOrder(input) {
      timeline.push('post:record-order');
      existingOrderRef = input.externalRef;
      recordedOrders.push(input);
    },
    async updateOrderStatus(input) {
      const target = recordedOrders.find(
        (o) => o.externalRef === input.externalRef,
      );
      if (target) {
        target.status = input.status;
      }
    },
    async updateBatchStatus(input: {
      batchId: string;
      eventId: string;
      status: BatchStatus;
      eventStatus: EventStatus;
    }) {
      if (existingBatch && existingBatch.id === input.batchId) {
        existingBatch = { ...existingBatch, status: input.status };
      }
      currentStatus = input.eventStatus;
    },
  };

  const swiggyAdapter: SwiggyOrderAdapter = {
    async placeBatchOrder(input) {
      timeline.push('post:swiggy-adapter');
      adapterCalls.push({
        eventId: input.eventId,
        batchKey: input.batchKey,
        lockedCount: input.lockedCount,
        unitPrice: input.unitPrice,
        totalBatchPrice: input.totalBatchPrice,
      });
      return {
        externalRef: `SIM-${input.batchKey}`,
        status: 'PLACED',
        simulated: true,
        provider: 'SIMULATED_SWIGGY',
        message: 'Simulated Swiggy confirmation — no real order was placed',
      };
    },
    async trackDelivery(externalRef, options) {
      triggerNextDeliveryStatus = async (status: SimulatedDeliveryStatus) => {
        await options?.onStatusChange?.({
          externalRef,
          status,
          simulated: true,
          provider: 'SIMULATED_DELIVERY',
          message: `Simulated status: ${status}`,
          updatedAt: NOW.toISOString(),
        });
      };
      return {
        externalRef,
        status: 'PLACED',
        simulated: true,
        provider: 'SIMULATED_DELIVERY',
        message: 'Simulated Swiggy confirmation — no real order was placed',
        updatedAt: NOW.toISOString(),
      };
    },
  };

  const service = createAutoOrderService({
    repository,
    swiggyAdapter,
    onBatchUpdate: (update) => {
      batchUpdates.push(update);
    },
  });

  return {
    service,
    timeline,
    recordedOrders,
    batchUpdates,
    adapterCalls,
    advanceDelivery: async (status: SimulatedDeliveryStatus) => {
      await triggerNextDeliveryStatus?.(status);
    },
    getStatus: () => currentStatus,
    getBatch: () => existingBatch,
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
      throw new Error('Expected TCP address');
    }
    await fn(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

describe('auto-order.service', () => {
  it('locks event, validates all 5 checks, computes finalBatchPrice, creates unique batch, transitions, and calls Swiggy adapter after commit', async () => {
    const h = createHarness({ lockedCount: 150, targetParticipants: 150 });

    const result = await h.service.triggerManualOrder(
      { eventId: EVENT_ID, actorId: ORGANISER_ID, actorRole: 'ORGANISER' },
      { now: NOW },
    );

    expect(result.simulated).toBe(true);
    expect(result.triggered).toBe(true);
    expect(result.duplicate).toBe(false);
    expect(result.eventStatus).toBe('ORDER_PLACED');
    expect(result.batch?.batchKey).toBe(buildBatchKey(EVENT_ID));
    expect(result.batch?.lockedCount).toBe(150);
    expect(result.batch?.finalTierPrice).toBe(125);
    expect(result.externalOrderRef).toBe(`SIM-${buildBatchKey(EVENT_ID)}`);
    expect(result.validationReport).toHaveLength(5);
    expect(result.validationReport.every((c) => c.passed)).toBe(true);

    // Ensure simulated adapter ran strictly AFTER transaction commit
    expect(h.timeline).toEqual([
      'tx:begin',
      'tx:lock-event-for-update',
      'tx:insert-batch',
      'tx:transition:LOCKING->THRESHOLD_REACHED->ORDER_PLACED',
      'tx:commit',
      'post:swiggy-adapter',
      'post:record-order',
    ]);
    expect(h.adapterCalls).toEqual([
      {
        eventId: EVENT_ID,
        batchKey: buildBatchKey(EVENT_ID),
        lockedCount: 150,
        unitPrice: 125,
        totalBatchPrice: 150 * 125,
      },
    ]);
    expect(h.recordedOrders).toHaveLength(1);
    expect(h.recordedOrders[0]?.isSimulated).toBe(true);
    expect(h.batchUpdates).toHaveLength(1);
    expect(h.batchUpdates[0]?.batchStatus).toBe('PLACED');
    expect(h.batchUpdates[0]?.simulated).toBe(true);

    // Simulated delivery progression updates orders, batch, event, and emits batch:update
    await h.advanceDelivery('IN_TRANSIT');
    expect(h.recordedOrders[0]?.status).toBe('IN_TRANSIT');
    expect(h.getBatch()?.status).toBe('IN_TRANSIT');
    expect(h.getStatus()).toBe('IN_TRANSIT');
    expect(h.batchUpdates[1]?.batchStatus).toBe('IN_TRANSIT');
    expect(h.batchUpdates[1]?.deliveryStatus).toBe('IN_TRANSIT');
    expect(h.batchUpdates[1]?.simulated).toBe(true);

    await h.advanceDelivery('DELIVERED_TO_CAMPUS');
    expect(h.recordedOrders[0]?.status).toBe('DELIVERED_TO_CAMPUS');
    expect(h.getBatch()?.status).toBe('RECEIVED');
    expect(h.getStatus()).toBe('RECEIVED');
    expect(h.batchUpdates[2]?.deliveryStatus).toBe('DELIVERED_TO_CAMPUS');
  });

  it('prevents duplicate batches both from existing row and unique constraint race (23505)', async () => {
    const h = createHarness({ lockedCount: 150 });

    const first = await h.service.triggerManualOrder(
      { eventId: EVENT_ID, actorId: ORGANISER_ID, actorRole: 'ORGANISER' },
      { now: NOW },
    );
    expect(first.triggered).toBe(true);

    const second = await h.service.triggerManualOrder(
      { eventId: EVENT_ID, actorId: ORGANISER_ID, actorRole: 'ORGANISER' },
      { now: NOW },
    );
    expect(second.triggered).toBe(false);
    expect(second.duplicate).toBe(true);
    expect(second.batch?.batchKey).toBe(first.batch?.batchKey);
    expect(h.adapterCalls).toHaveLength(1);

    const raceHarness = createHarness({
      lockedCount: 150,
      throwUniqueOnInsert: true,
    });
    const raceResult = await raceHarness.service.triggerManualOrder(
      { eventId: EVENT_ID, actorId: ORGANISER_ID, actorRole: 'ORGANISER' },
      { now: NOW },
    );
    expect(raceResult.triggered).toBe(false);
    expect(raceResult.duplicate).toBe(true);
    expect(raceHarness.adapterCalls).toHaveLength(0);
  });

  it('returns complete pass/fail validation report and blocks batch creation when any check fails', async () => {
    const h = createHarness({
      status: 'NEGOTIATING',
      lockedCount: 30,
      budgetPerPerson: 150,
      autoOrderEnabled: false,
      approvedMenuCount: 0,
      acceptedQuote: {
        id: QUOTE_ID,
        restaurantId: RESTAURANT_ID,
        validUntil: PAST_EXPIRED,
        tierPrices: [
          { minParticipants: 1, pricePerMeal: 160 },
          { minParticipants: 150, pricePerMeal: 125 },
        ],
      },
    });

    const result = await h.service.triggerManualOrder(
      { eventId: EVENT_ID, actorId: ORGANISER_ID, actorRole: 'ORGANISER' },
      { now: NOW },
    );

    expect(result.triggered).toBe(false);
    expect(result.duplicate).toBe(false);
    expect(result.batch).toBeNull();
    expect(h.getStatus()).toBe('NEGOTIATING');
    expect(h.adapterCalls).toHaveLength(0);
    expect(result.validationReport.map((c) => [c.check, c.passed])).toEqual([
      ['EVENT_IN_LOCKING', false],
      ['QUOTE_NOT_EXPIRED', false],
      ['MENU_APPROVED', false],
      ['ORGANISER_AUTHORISED', false],
      ['BUDGET_NOT_EXCEEDED', false],
    ]);
  });

  it('auto-triggers on participant.locked only when locked count reaches target', async () => {
    const h = createHarness({ lockedCount: 149, targetParticipants: 150 });
    const eventBus = createDomainEventBus();
    eventBus.onParticipantLocked(async (payload) => {
      await h.service.handleParticipantLocked(payload, { now: NOW });
    });

    const below = await h.service.handleParticipantLocked(
      {
        eventId: EVENT_ID,
        participantId: randomUUID(),
        userId: STUDENT_ID,
        reason: 'PAYMENT_SUCCESS',
        lockedCount: 149,
        occurredAt: NOW.toISOString(),
      },
      { now: NOW },
    );
    expect(below.triggered).toBe(false);
    expect(h.getBatch()).toBeNull();

    const reachedHarness = createHarness({
      lockedCount: 150,
      targetParticipants: 150,
    });
    const reached = await reachedHarness.service.handleParticipantLocked(
      {
        eventId: EVENT_ID,
        participantId: randomUUID(),
        userId: STUDENT_ID,
        reason: 'PAYMENT_SUCCESS',
        lockedCount: 150,
        occurredAt: NOW.toISOString(),
      },
      { now: NOW },
    );
    expect(reached.triggered).toBe(true);
    expect(reached.eventStatus).toBe('ORDER_PLACED');
  });

  it('serves POST /events/:id/trigger-order with RBAC and 409 validation report', async () => {
    const okHarness = createHarness({ lockedCount: 150 });
    const appOk = createApp({
      corsOrigin: 'http://localhost:5173',
      checkDb: async () => undefined,
      ordersRouter: createOrdersRouter({
        autoOrderService: okHarness.service,
        jwtSecret: JWT_SECRET,
      }),
    });

    const orgToken = signAccessToken(
      { id: ORGANISER_ID, email: 'org@demo.edu', role: 'ORGANISER' },
      JWT_SECRET,
    );
    const otherOrgToken = signAccessToken(
      { id: OTHER_ORGANISER_ID, email: 'org2@demo.edu', role: 'ORGANISER' },
      JWT_SECRET,
    );
    const studentToken = signAccessToken(
      { id: STUDENT_ID, email: 'student@demo.edu', role: 'STUDENT' },
      JWT_SECRET,
    );

    await withServer(appOk, async (baseUrl) => {
      const studentRes = await fetch(
        `${baseUrl}/events/${EVENT_ID}/trigger-order`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${studentToken}` },
        },
      );
      expect(studentRes.status).toBe(403);

      const otherOrgRes = await fetch(
        `${baseUrl}/events/${EVENT_ID}/trigger-order`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${otherOrgToken}` },
        },
      );
      expect(otherOrgRes.status).toBe(403);

      const okRes = await fetch(`${baseUrl}/events/${EVENT_ID}/trigger-order`, {
        method: 'POST',
        headers: { authorization: `Bearer ${orgToken}` },
      });
      expect(okRes.status).toBe(200);
      const body = AutoOrderTriggerResponseSchema.parse(await okRes.json());
      expect(body.simulated).toBe(true);
      expect(body.triggered).toBe(true);
      expect(body.validationReport.every((c) => c.passed)).toBe(true);
    });

    const failHarness = createHarness({ autoOrderEnabled: false });
    const appFail = createApp({
      corsOrigin: 'http://localhost:5173',
      checkDb: async () => undefined,
      ordersRouter: createOrdersRouter({
        autoOrderService: failHarness.service,
        jwtSecret: JWT_SECRET,
      }),
    });

    await withServer(appFail, async (baseUrl) => {
      const failRes = await fetch(
        `${baseUrl}/events/${EVENT_ID}/trigger-order`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${orgToken}` },
        },
      );
      expect(failRes.status).toBe(409);
      const parsed = ApiErrorSchema.parse(await failRes.json());
      expect(parsed.error.code).toBe('AUTO_ORDER_VALIDATION_FAILED');
      const details = parsed.error.details as {
        validationReport: Array<{ check: string; passed: boolean }>;
      };
      expect(
        details.validationReport.find((c) => c.check === 'ORGANISER_AUTHORISED')
          ?.passed,
      ).toBe(false);
    });
  });
});
