import { randomUUID } from 'node:crypto';
import type {
  BatchStatus,
  EventBatchSummary,
  EventStatus,
  ParticipantStatus,
  PaymentStatus,
} from '@campuspulse/shared';
import { describe, expect, it } from 'vitest';
import { SimulatedPaymentProvider } from '../../integrations/payment/index.js';
import type { SwiggyOrderAdapter } from '../../integrations/swiggy/index.js';
import {
  createDomainEventBus,
  type ParticipantLockedEvent,
} from '../../utils/event-bus.js';
import {
  buildBatchKey,
  createAutoOrderService,
  type AutoOrderRepository,
} from '../orders/auto-order.service.js';
import {
  createLockService,
  type LockRepository,
} from '../participants/lock.service.js';
import type {
  ParticipantRecord,
  ParticipantsRepository,
} from '../participants/participants.repository.js';
import type {
  PaymentRecord,
  PaymentsRepository,
} from './payments.repository.js';
import { createPaymentsService } from './payments.service.js';

const TOTAL_PARTICIPANTS = 150;
const EVENT_ID = '11111111-1111-4111-8111-111111111111';
const ORGANISER_ID = '22222222-2222-4222-8222-222222222222';
const RESTAURANT_ID = '33333333-3333-4333-8333-333333333333';
const QUOTE_ID = '44444444-4444-4444-8444-444444444444';
const MEAL_ID = '55555555-5555-4555-8555-555555555555';
const FUTURE_DEADLINE = new Date('2030-02-15T13:30:00.000Z');
const VALID_QUOTE_UNTIL = new Date('2030-02-15T18:00:00.000Z');
const NOW = new Date('2027-02-15T10:00:00.000Z');

/**
 * Simple FIFO async mutex simulating Postgres SELECT ... FOR UPDATE row locks.
 */
class AsyncMutex {
  private queue: Array<() => void> = [];
  private locked = false;

  async runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await fn();
    } finally {
      this.release();
    }
  }

  private acquire(): Promise<void> {
    if (!this.locked) {
      this.locked = true;
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.queue.push(resolve);
    });
  }

  private release(): void {
    const next = this.queue.shift();
    if (next) {
      next();
    } else {
      this.locked = false;
    }
  }
}

function yieldTick(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

describe('concurrent 150-participant checkout integration', () => {
  it('locks exactly 150 participants, creates exactly 1 batch at ₹125, and prevents duplicate payments under parallel callbacks', async () => {
    const eventLock = new AsyncMutex();
    const paymentLocks = new Map<string, AsyncMutex>();
    const participantLocks = new Map<string, AsyncMutex>();

    let eventStatus: EventStatus = 'LOCKING';
    const participantsMap = new Map<string, ParticipantRecord>();
    const paymentsMap = new Map<string, PaymentRecord>();
    const idempotencyIndex = new Map<string, string>();
    const batchesByEvent = new Map<string, EventBatchSummary>();
    const batchesByKey = new Map<string, EventBatchSummary>();
    const recordedOrders: Array<{
      batchId: string;
      externalRef: string;
      status: string;
      isSimulated: true;
    }> = [];
    const adapterPlaceCalls: Array<{
      batchKey: string;
      lockedCount: number;
      unitPrice: number;
    }> = [];
    const lockedEvents: ParticipantLockedEvent[] = [];

    const getPaymentLock = (id: string): AsyncMutex => {
      let m = paymentLocks.get(id);
      if (!m) {
        m = new AsyncMutex();
        paymentLocks.set(id, m);
      }
      return m;
    };

    const getParticipantLock = (id: string): AsyncMutex => {
      let m = participantLocks.get(id);
      if (!m) {
        m = new AsyncMutex();
        participantLocks.set(id, m);
      }
      return m;
    };

    // Seed 150 SELECTED participants for the event
    const seedParticipants: ParticipantRecord[] = [];
    for (let i = 0; i < TOTAL_PARTICIPANTS; i += 1) {
      const p: ParticipantRecord = {
        id: randomUUID(),
        eventId: EVENT_ID,
        userId: randomUUID(),
        mealId: MEAL_ID,
        status: 'SELECTED',
      };
      participantsMap.set(p.id, p);
      seedParticipants.push(p);
    }

    const participantsRepository: ParticipantsRepository = {
      async findByEventAndUser(eventId, userId) {
        for (const p of participantsMap.values()) {
          if (p.eventId === eventId && p.userId === userId) return p;
        }
        return null;
      },
      async findById(id) {
        return participantsMap.get(id) ?? null;
      },
      async createRegistered(eventId, userId) {
        const p: ParticipantRecord = {
          id: randomUUID(),
          eventId,
          userId,
          mealId: null,
          status: 'REGISTERED',
        };
        participantsMap.set(p.id, p);
        return p;
      },
      async setSelectedMeal(participantId, mealId) {
        const existing = participantsMap.get(participantId);
        if (!existing) throw new Error('Participant not found');
        const updated: ParticipantRecord = {
          ...existing,
          mealId,
          status: 'SELECTED',
        };
        participantsMap.set(participantId, updated);
        return updated;
      },
    };

    let finalizedSuccessCount = 0;

    const paymentsRepository: PaymentsRepository = {
      async findById(id) {
        return paymentsMap.get(id) ?? null;
      },
      async findByIdempotencyKey(key) {
        const id = idempotencyIndex.get(key);
        return id ? (paymentsMap.get(id) ?? null) : null;
      },
      async createPending(input) {
        // Simulates UNIQUE(idempotency_key) ON CONFLICT DO NOTHING
        await yieldTick();
        const existingId = idempotencyIndex.get(input.idempotencyKey);
        if (existingId) {
          return { payment: paymentsMap.get(existingId)!, created: false };
        }
        const record: PaymentRecord = {
          id: randomUUID(),
          participantId: input.participantId,
          amount: input.amount,
          status: 'PENDING',
          idempotencyKey: input.idempotencyKey,
          providerRef: input.providerRef,
          isSimulated: true,
          createdAt: NOW,
        };
        paymentsMap.set(record.id, record);
        idempotencyIndex.set(record.idempotencyKey, record.id);
        return { payment: record, created: true };
      },
      async completePaymentTransaction(input) {
        // Simulates SELECT ... FROM payments WHERE id = $1 FOR UPDATE
        return getPaymentLock(input.paymentId).runExclusive(async () => {
          const existing = paymentsMap.get(input.paymentId);
          if (!existing) return null;
          const participant = participantsMap.get(existing.participantId);
          if (!participant) throw new Error('Participant not found');

          await yieldTick();

          if (existing.status !== 'PENDING') {
            return {
              payment: existing,
              participantStatus: participant.status,
              duplicateCallbackIgnored: true,
            };
          }

          const updated: PaymentRecord = {
            ...existing,
            status: input.outcome,
          };
          paymentsMap.set(updated.id, updated);
          if (input.outcome === 'SUCCESS') {
            finalizedSuccessCount += 1;
          }

          return {
            payment: updated,
            participantStatus: participant.status,
            duplicateCallbackIgnored: false,
          };
        });
      },
    };

    const countLocked = (): number => {
      let count = 0;
      for (const p of participantsMap.values()) {
        if (p.status === 'LOCKED' || p.status === 'COLLECTED') count += 1;
      }
      return count;
    };

    const lockRepository: LockRepository = {
      async runInTransaction(fn) {
        // Matches lock.service.ts: acquire event row lock FIRST, then participant row lock
        return eventLock.runExclusive(async () => {
          return fn({
            async getSnapshot(participantId, paymentId) {
              const pRef = participantsMap.get(participantId);
              if (!pRef) return null;
              return getParticipantLock(participantId).runExclusive(
                async () => {
                  await yieldTick();
                  const p = participantsMap.get(participantId)!;
                  const pay = paymentId ? paymentsMap.get(paymentId) : null;
                  return {
                    participant: {
                      id: p.id,
                      eventId: p.eventId,
                      userId: p.userId,
                      status: p.status,
                    },
                    event: {
                      id: EVENT_ID,
                      status: eventStatus,
                      selectionDeadline: FUTURE_DEADLINE,
                    },
                    payment: pay
                      ? {
                          id: pay.id,
                          participantId: pay.participantId,
                          status: pay.status,
                        }
                      : null,
                    lockedCount: countLocked(),
                  };
                },
              );
            },
            async markLocked(input) {
              const p = participantsMap.get(input.participantId)!;
              if (p.status === 'REGISTERED' || p.status === 'SELECTED') {
                participantsMap.set(input.participantId, {
                  ...p,
                  status: 'LOCKED',
                });
              }
              return { lockedCount: countLocked() };
            },
          });
        });
      },
    };

    const autoOrderRepository: AutoOrderRepository = {
      async runInTransaction(fn) {
        // Simulates SELECT ... FROM events WHERE id = $1 FOR UPDATE
        return eventLock.runExclusive(async () => {
          return fn({
            async lockAndGetSnapshot(eventId) {
              if (eventId !== EVENT_ID) return null;
              await yieldTick();
              const existingBatch = batchesByEvent.get(eventId) ?? null;
              return {
                event: {
                  id: EVENT_ID,
                  organiserId: ORGANISER_ID,
                  name: 'HackNight 2027',
                  venue: 'Main Auditorium',
                  status: eventStatus,
                  deliveryTime: '20:45',
                },
                config: {
                  targetParticipants: TOTAL_PARTICIPANTS,
                  minThreshold: 50,
                  budgetPerPerson: 150,
                  sponsorContribution: 0,
                  autoOrderEnabled: true,
                },
                lockedCount: countLocked(),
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
                approvedMenuCount: 3,
                existingBatch,
                existingOrderRef: recordedOrders[0]?.externalRef ?? null,
              };
            },
            async insertBatch(input) {
              // Enforce UNIQUE(event_id) and UNIQUE(batch_key)
              if (
                batchesByEvent.has(input.eventId) ||
                batchesByKey.has(input.batchKey)
              ) {
                throw Object.assign(new Error('duplicate key value'), {
                  code: '23505',
                });
              }
              const batch: EventBatchSummary = {
                id: randomUUID(),
                eventId: input.eventId,
                batchKey: input.batchKey,
                lockedCount: input.lockedCount,
                finalTierPrice: input.finalTierPrice,
                status: 'PLACED',
                placedAt: input.placedAt.toISOString(),
              };
              batchesByEvent.set(input.eventId, batch);
              batchesByKey.set(input.batchKey, batch);
              return batch;
            },
            async transitionEventToOrderPlaced(input) {
              eventStatus = input.to;
            },
          });
        });
      },
      async recordOrder(input) {
        recordedOrders.push({
          batchId: input.batchId,
          externalRef: input.externalRef,
          status: input.status,
          isSimulated: input.isSimulated,
        });
      },
      async updateOrderStatus() {},
      async updateBatchStatus(input: {
        batchId: string;
        eventId: string;
        status: BatchStatus;
        eventStatus: EventStatus;
      }) {
        const b = batchesByEvent.get(input.eventId);
        if (b) {
          batchesByEvent.set(input.eventId, { ...b, status: input.status });
        }
        eventStatus = input.eventStatus;
      },
    };

    const swiggyAdapter: SwiggyOrderAdapter = {
      async placeBatchOrder(manifest) {
        adapterPlaceCalls.push({
          batchKey: manifest.batchKey,
          lockedCount: manifest.lockedCount,
          unitPrice: manifest.unitPrice,
        });
        return {
          externalRef: `SIM-${manifest.batchKey}`,
          status: 'PLACED',
          simulated: true,
          provider: 'SIMULATED_SWIGGY',
          message: 'Simulated Swiggy confirmation — no real order was placed',
        };
      },
      async trackDelivery(externalRef) {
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

    const eventBus = createDomainEventBus();
    const lockService = createLockService({ lockRepository, eventBus });
    const autoOrderService = createAutoOrderService({
      repository: autoOrderRepository,
      swiggyAdapter,
    });
    const pendingAutoOrders: Array<Promise<unknown>> = [];
    eventBus.onParticipantLocked((payload) => {
      lockedEvents.push(payload);
      pendingAutoOrders.push(
        autoOrderService.handleParticipantLocked(payload, { now: NOW }),
      );
    });

    const paymentsService = createPaymentsService({
      paymentsRepository,
      participantsRepository,
      paymentProvider: new SimulatedPaymentProvider(),
      lockService,
    });

    // 1. Initiate 150 unique payments (+ 20 parallel duplicate replays)
    const initiated = await Promise.all(
      seedParticipants.map((p, idx) =>
        paymentsService.initiate(
          { id: p.userId, role: 'STUDENT' },
          { participantId: p.id, amount: 150 },
          {
            idempotencyKey: `idem-hacknight-${String(idx).padStart(4, '0')}`,
            scenario: 'SUCCESS',
          },
        ),
      ),
    );

    const duplicateInitiates = await Promise.all(
      seedParticipants.slice(0, 20).map((p, idx) =>
        paymentsService.initiate(
          { id: p.userId, role: 'STUDENT' },
          { participantId: p.id, amount: 150 },
          {
            idempotencyKey: `idem-hacknight-${String(idx).padStart(4, '0')}`,
            scenario: 'SUCCESS',
          },
        ),
      ),
    );
    expect(duplicateInitiates.every((r) => r.created === false)).toBe(true);
    expect(paymentsMap.size).toBe(TOTAL_PARTICIPANTS);

    // 2. Fire all 150 payment callbacks + 25 duplicate concurrent replays in parallel!
    const allCallbacks = [
      ...initiated.map((r, idx) => ({
        paymentId: r.response.payment.id,
        actorId: seedParticipants[idx]!.userId,
        isReplay: false,
      })),
      ...initiated.slice(0, 25).map((r, idx) => ({
        paymentId: r.response.payment.id,
        actorId: seedParticipants[idx]!.userId,
        isReplay: true,
      })),
    ];

    const callbackResults = await Promise.all(
      allCallbacks.map((cb) =>
        paymentsService.simulateCallback(
          { id: cb.actorId, role: 'STUDENT' },
          { paymentId: cb.paymentId, outcome: 'SUCCESS' },
        ),
      ),
    );

    await Promise.all(pendingAutoOrders);

    // Assert 1: Exactly 150 participants are LOCKED
    const lockedParticipants = [...participantsMap.values()].filter(
      (p) => p.status === ('LOCKED' as ParticipantStatus),
    );
    expect(lockedParticipants).toHaveLength(150);

    // Strictly monotonic participant.locked events 1..150 with no duplicates
    expect(lockedEvents).toHaveLength(150);
    expect(lockedEvents.map((e) => e.lockedCount)).toEqual(
      Array.from({ length: 150 }, (_, i) => i + 1),
    );
    expect(new Set(lockedEvents.map((e) => e.participantId)).size).toBe(150);

    // Assert 2: Exactly one event_batches row exists
    expect(batchesByEvent.size).toBe(1);
    expect(batchesByKey.size).toBe(1);
    const batch = batchesByEvent.get(EVENT_ID)!;
    expect(batch.batchKey).toBe(buildBatchKey(EVENT_ID));
    expect(batch.lockedCount).toBe(150);

    // Assert 3: No duplicate payments (and duplicate callbacks were ignored)
    expect(paymentsMap.size).toBe(150);
    expect(finalizedSuccessCount).toBe(150);
    expect(
      [...paymentsMap.values()].every(
        (p) => p.status === ('SUCCESS' as PaymentStatus),
      ),
    ).toBe(true);
    expect(
      callbackResults.filter((r) => r.duplicateCallbackIgnored === true),
    ).toHaveLength(25);

    // Assert 4: Final tier is ₹125 and adapter called strictly once
    expect(batch.finalTierPrice).toBe(125);
    expect(eventStatus).toBe('ORDER_PLACED');
    expect(adapterPlaceCalls).toEqual([
      {
        batchKey: buildBatchKey(EVENT_ID),
        lockedCount: 150,
        unitPrice: 125,
      },
    ]);
    expect(recordedOrders).toHaveLength(1);
    expect(recordedOrders[0]?.isSimulated).toBe(true);
  });
});
