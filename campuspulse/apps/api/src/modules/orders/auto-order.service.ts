import type {
  AutoOrderTriggerResponse,
  BatchStatus,
  EventBatchSummary,
  EventStatus,
  LiveBatchUpdate,
  SimulatedDeliveryStatus,
  TierPrice,
  UserRole,
  ValidationCheckResult,
} from '@campuspulse/shared';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { db as defaultDb } from '../../db/client.js';
import {
  auditLogs,
  eventBatches,
  eventConfigs,
  eventMenuItems,
  events,
  orders,
  participants,
  restaurantQuotes,
} from '../../db/schema/index.js';
import type { SwiggyOrderAdapter } from '../../integrations/swiggy/swiggy-adapter.js';
import { AppError } from '../../utils/errors.js';
import type { ParticipantLockedEvent } from '../../utils/event-bus.js';
import { logger, type Logger } from '../../utils/logger.js';
import { transition } from '../events/state-machine.js';
import {
  DEFAULT_DEMO_TIERS,
  finalBatchPrice,
  type PricingTier,
} from '../pricing/tiers.js';

export function buildBatchKey(eventId: string): string {
  return `${eventId}-BATCH-1`;
}

function toPricingTiers(
  tierPrices: readonly TierPrice[] | null | undefined,
): readonly PricingTier[] {
  if (!tierPrices || tierPrices.length === 0) {
    return DEFAULT_DEMO_TIERS;
  }
  const sorted = [...tierPrices].sort(
    (a, b) => a.minParticipants - b.minParticipants,
  );
  return sorted.map((tier, idx) => {
    const next = sorted[idx + 1];
    return {
      tierName: `Tier ${tier.minParticipants}${next ? `–${next.minParticipants - 1}` : '+'}`,
      minParticipants: tier.minParticipants,
      maxParticipants: next ? next.minParticipants - 1 : null,
      pricePerMeal: tier.pricePerMeal,
    };
  });
}

function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { code?: unknown; cause?: unknown };
  if (candidate.code === '23505') return true;
  if (candidate.cause && typeof candidate.cause === 'object') {
    const cause = candidate.cause as { code?: unknown };
    return cause.code === '23505';
  }
  return false;
}

export interface AutoOrderSnapshot {
  event: {
    id: string;
    organiserId: string;
    name: string;
    venue: string;
    status: EventStatus;
    deliveryTime: string;
  };
  config: {
    targetParticipants: number;
    minThreshold: number;
    budgetPerPerson: number;
    sponsorContribution: number;
    autoOrderEnabled: boolean;
  };
  lockedCount: number;
  acceptedQuote: {
    id: string;
    restaurantId: string;
    validUntil: Date;
    tierPrices: TierPrice[];
  } | null;
  approvedMenuCount: number;
  existingBatch: EventBatchSummary | null;
  existingOrderRef: string | null;
}

export interface AutoOrderTransactionContext {
  lockAndGetSnapshot(eventId: string): Promise<AutoOrderSnapshot | null>;
  insertBatch(input: {
    eventId: string;
    batchKey: string;
    lockedCount: number;
    finalTierPrice: number;
    placedAt: Date;
  }): Promise<EventBatchSummary>;
  transitionEventToOrderPlaced(input: {
    eventId: string;
    actorId: string | null;
    from: EventStatus;
    via: 'THRESHOLD_REACHED';
    to: 'ORDER_PLACED';
    batchId: string;
    batchKey: string;
    lockedCount: number;
    finalTierPrice: number;
  }): Promise<void>;
}

export interface AutoOrderRepository {
  runInTransaction<T>(
    fn: (tx: AutoOrderTransactionContext) => Promise<T>,
  ): Promise<T>;
  recordOrder(input: {
    batchId: string;
    restaurantId: string;
    externalRef: string;
    status: string;
    isSimulated: true;
  }): Promise<void>;
  updateOrderStatus(input: {
    externalRef: string;
    status: SimulatedDeliveryStatus;
  }): Promise<void>;
  updateBatchStatus(input: {
    batchId: string;
    eventId: string;
    status: BatchStatus;
    eventStatus: EventStatus;
  }): Promise<void>;
}

export function createDrizzleAutoOrderRepository(
  database: typeof defaultDb,
): AutoOrderRepository {
  return {
    async runInTransaction<T>(
      fn: (tx: AutoOrderTransactionContext) => Promise<T>,
    ): Promise<T> {
      return database.transaction(async (dbTx) => {
        const ctx: AutoOrderTransactionContext = {
          async lockAndGetSnapshot(
            eventId: string,
          ): Promise<AutoOrderSnapshot | null> {
            // 1. Lock the event row (SELECT ... FOR UPDATE)
            const [lockedEvent] = await dbTx
              .select({
                id: events.id,
                organiserId: events.organiserId,
                name: events.name,
                venue: events.venue,
                status: events.status,
              })
              .from(events)
              .where(eq(events.id, eventId))
              .for('update')
              .limit(1);

            if (!lockedEvent) return null;

            const [configRow] = await dbTx
              .select({
                targetParticipants: eventConfigs.targetParticipants,
                minThreshold: eventConfigs.minThreshold,
                budgetPerPerson: eventConfigs.budgetPerPerson,
                sponsorContribution: eventConfigs.sponsorContribution,
                autoOrderEnabled: eventConfigs.autoOrderEnabled,
                deliveryTime: eventConfigs.deliveryTime,
              })
              .from(eventConfigs)
              .where(eq(eventConfigs.eventId, eventId))
              .limit(1);

            if (!configRow) {
              throw new AppError(
                500,
                'EVENT_CONFIG_MISSING',
                'Event configuration not found',
              );
            }

            const [countRow] = await dbTx
              .select({ count: sql<number>`count(*)::int` })
              .from(participants)
              .where(
                and(
                  eq(participants.eventId, eventId),
                  inArray(participants.status, ['LOCKED', 'COLLECTED']),
                ),
              );

            const [quoteRow] = await dbTx
              .select({
                id: restaurantQuotes.id,
                restaurantId: restaurantQuotes.restaurantId,
                validUntil: restaurantQuotes.validUntil,
                tierPrices: restaurantQuotes.tierPrices,
              })
              .from(restaurantQuotes)
              .where(
                and(
                  eq(restaurantQuotes.eventId, eventId),
                  eq(restaurantQuotes.status, 'ACCEPTED'),
                ),
              )
              .orderBy(desc(restaurantQuotes.createdAt))
              .limit(1);

            const [menuCountRow] = await dbTx
              .select({ count: sql<number>`count(*)::int` })
              .from(eventMenuItems)
              .where(
                and(
                  eq(eventMenuItems.eventId, eventId),
                  eq(eventMenuItems.approved, true),
                ),
              );

            const [batchRow] = await dbTx
              .select()
              .from(eventBatches)
              .where(eq(eventBatches.eventId, eventId))
              .limit(1);

            let existingOrderRef: string | null = null;
            if (batchRow) {
              const [orderRow] = await dbTx
                .select({ externalRef: orders.externalRef })
                .from(orders)
                .where(eq(orders.batchId, batchRow.id))
                .orderBy(desc(orders.createdAt))
                .limit(1);
              existingOrderRef = orderRow?.externalRef ?? null;
            }

            return {
              event: {
                ...lockedEvent,
                deliveryTime: configRow.deliveryTime,
              },
              config: {
                targetParticipants: configRow.targetParticipants,
                minThreshold: configRow.minThreshold,
                budgetPerPerson: configRow.budgetPerPerson,
                sponsorContribution: configRow.sponsorContribution,
                autoOrderEnabled: configRow.autoOrderEnabled,
              },
              lockedCount: countRow?.count ?? 0,
              acceptedQuote: quoteRow ?? null,
              approvedMenuCount: menuCountRow?.count ?? 0,
              existingBatch: batchRow
                ? {
                    id: batchRow.id,
                    eventId: batchRow.eventId,
                    batchKey: batchRow.batchKey,
                    lockedCount: batchRow.lockedCount,
                    finalTierPrice: batchRow.finalTierPrice,
                    status: batchRow.status,
                    placedAt: batchRow.placedAt?.toISOString() ?? null,
                  }
                : null,
              existingOrderRef,
            };
          },

          async insertBatch(input): Promise<EventBatchSummary> {
            const [inserted] = await dbTx
              .insert(eventBatches)
              .values({
                eventId: input.eventId,
                batchKey: input.batchKey,
                lockedCount: input.lockedCount,
                finalTierPrice: input.finalTierPrice,
                status: 'PLACED',
                placedAt: input.placedAt,
              })
              .returning();

            if (!inserted) {
              throw new AppError(
                500,
                'BATCH_INSERT_FAILED',
                'Failed to create event batch record',
              );
            }

            return {
              id: inserted.id,
              eventId: inserted.eventId,
              batchKey: inserted.batchKey,
              lockedCount: inserted.lockedCount,
              finalTierPrice: inserted.finalTierPrice,
              status: inserted.status,
              placedAt: inserted.placedAt?.toISOString() ?? null,
            };
          },

          async transitionEventToOrderPlaced(input): Promise<void> {
            await dbTx
              .update(events)
              .set({ status: input.to })
              .where(eq(events.id, input.eventId));

            await dbTx.insert(auditLogs).values([
              {
                entity: 'event',
                entityId: input.eventId,
                action: 'EVENT_THRESHOLD_REACHED',
                actorId: input.actorId,
                metadata: {
                  from: input.from,
                  to: input.via,
                  batchId: input.batchId,
                  batchKey: input.batchKey,
                  lockedCount: input.lockedCount,
                },
              },
              {
                entity: 'event',
                entityId: input.eventId,
                action: 'EVENT_ORDER_PLACED',
                actorId: input.actorId,
                metadata: {
                  from: input.via,
                  to: input.to,
                  batchId: input.batchId,
                  batchKey: input.batchKey,
                  lockedCount: input.lockedCount,
                  finalTierPrice: input.finalTierPrice,
                },
              },
            ]);
          },
        };

        return fn(ctx);
      });
    },

    async recordOrder(input): Promise<void> {
      await database.insert(orders).values({
        batchId: input.batchId,
        restaurantId: input.restaurantId,
        externalRef: input.externalRef,
        status: input.status,
        isSimulated: input.isSimulated,
      });
    },

    async updateOrderStatus(input): Promise<void> {
      await database
        .update(orders)
        .set({ status: input.status })
        .where(eq(orders.externalRef, input.externalRef));
    },

    async updateBatchStatus(input): Promise<void> {
      await database.transaction(async (dbTx) => {
        await dbTx
          .update(eventBatches)
          .set({ status: input.status })
          .where(eq(eventBatches.id, input.batchId));
        await dbTx
          .update(events)
          .set({ status: input.eventStatus })
          .where(eq(events.id, input.eventId));
      });
    },
  };
}

interface TransactionOutcome {
  kind: 'CREATED' | 'DUPLICATE' | 'VALIDATION_FAILED' | 'THRESHOLD_NOT_REACHED';
  eventStatus: EventStatus;
  batch: EventBatchSummary | null;
  externalOrderRef: string | null;
  validationReport: ValidationCheckResult[];
  postCommit?: {
    eventId: string;
    batchId: string;
    batchKey: string;
    restaurantId: string;
    lockedCount: number;
    unitPrice: number;
    totalBatchPrice: number;
    venue: string;
    deliveryTime: string;
  };
}

function buildValidationReport(
  snapshot: AutoOrderSnapshot,
  unitPrice: number,
  now: Date,
): ValidationCheckResult[] {
  const eventInLocking = snapshot.event.status === 'LOCKING';
  const quoteNotExpired =
    snapshot.acceptedQuote !== null &&
    snapshot.acceptedQuote.validUntil.getTime() > now.getTime();
  const menuApproved = snapshot.approvedMenuCount > 0;
  const organiserAuthorised = snapshot.config.autoOrderEnabled === true;
  const budgetNotExceeded = unitPrice <= snapshot.config.budgetPerPerson;

  return [
    {
      check: 'EVENT_IN_LOCKING',
      passed: eventInLocking,
      message: eventInLocking
        ? 'Event is in LOCKING status.'
        : `Event must be in LOCKING status (current: ${snapshot.event.status}).`,
    },
    {
      check: 'QUOTE_NOT_EXPIRED',
      passed: quoteNotExpired,
      message:
        snapshot.acceptedQuote === null
          ? 'No accepted restaurant quote found for this event.'
          : quoteNotExpired
            ? `Accepted quote is valid until ${snapshot.acceptedQuote.validUntil.toISOString()}.`
            : `Accepted quote expired at ${snapshot.acceptedQuote.validUntil.toISOString()}.`,
    },
    {
      check: 'MENU_APPROVED',
      passed: menuApproved,
      message: menuApproved
        ? `${snapshot.approvedMenuCount} menu item(s) approved.`
        : 'No menu items have been approved yet.',
    },
    {
      check: 'ORGANISER_AUTHORISED',
      passed: organiserAuthorised,
      message: organiserAuthorised
        ? 'Organiser authorised auto-order placement (auto_order_enabled = true).'
        : 'Auto-order is not authorised (auto_order_enabled = false).',
    },
    {
      check: 'BUDGET_NOT_EXCEEDED',
      passed: budgetNotExceeded,
      message: budgetNotExceeded
        ? `Final tier price ₹${unitPrice} is within budget ceiling ₹${snapshot.config.budgetPerPerson}.`
        : `Final tier price ₹${unitPrice} exceeds budget ceiling ₹${snapshot.config.budgetPerPerson}.`,
    },
  ];
}

export interface AutoOrderService {
  triggerManualOrder(
    input: { eventId: string; actorId: string; actorRole: UserRole },
    options?: { now?: Date },
  ): Promise<AutoOrderTriggerResponse>;
  handleParticipantLocked(
    event: ParticipantLockedEvent,
    options?: { now?: Date },
  ): Promise<AutoOrderTriggerResponse>;
  closeAtDeadline(
    input: { eventId: string; actorId?: string | null },
    options?: { now?: Date },
  ): Promise<AutoOrderTriggerResponse>;
}

function mapDeliveryToBatchAndEventStatus(
  deliveryStatus: SimulatedDeliveryStatus,
): { batchStatus: BatchStatus; eventStatus: EventStatus } {
  if (deliveryStatus === 'IN_TRANSIT') {
    return { batchStatus: 'IN_TRANSIT', eventStatus: 'IN_TRANSIT' };
  }
  if (deliveryStatus === 'DELIVERED_TO_CAMPUS') {
    return { batchStatus: 'RECEIVED', eventStatus: 'RECEIVED' };
  }
  return { batchStatus: 'PLACED', eventStatus: 'ORDER_PLACED' };
}

export function createAutoOrderService(deps: {
  repository: AutoOrderRepository;
  swiggyAdapter?: SwiggyOrderAdapter;
  onBatchUpdate?: (update: LiveBatchUpdate) => void;
  onOrderPlaced?: (input: {
    eventId: string;
    actorId: string | null;
  }) => void | Promise<void>;
  log?: Logger;
}): AutoOrderService {
  const log = deps.log ?? logger;

  async function executeAutoOrder(input: {
    eventId: string;
    actorId: string | null;
    actorRole?: UserRole;
    triggerSource: 'AUTO_THRESHOLD' | 'MANUAL' | 'CLOSE_AT_DEADLINE';
    now: Date;
  }): Promise<AutoOrderTriggerResponse> {
    let outcome: TransactionOutcome;

    try {
      outcome = await deps.repository.runInTransaction(async (tx) => {
        // 1. Lock the event row (SELECT ... FOR UPDATE)
        const snapshot = await tx.lockAndGetSnapshot(input.eventId);
        if (!snapshot) {
          throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
        }

        if (
          input.triggerSource === 'MANUAL' &&
          input.actorRole !== 'ADMIN' &&
          snapshot.event.organiserId !== input.actorId
        ) {
          throw new AppError(
            403,
            'FORBIDDEN',
            'Only the event organiser or admin can trigger an order',
          );
        }

        const tiers = toPricingTiers(snapshot.acceptedQuote?.tierPrices);
        const batchSummary = finalBatchPrice(snapshot.lockedCount, tiers);
        const validationReport = buildValidationReport(
          snapshot,
          batchSummary.unitPrice,
          input.now,
        );

        // Duplicate batch guard
        if (snapshot.existingBatch) {
          return {
            kind: 'DUPLICATE',
            eventStatus: snapshot.event.status,
            batch: snapshot.existingBatch,
            externalOrderRef: snapshot.existingOrderRef,
            validationReport,
          };
        }

        // For automatic triggers, skip quietly until target is reached
        if (
          input.triggerSource === 'AUTO_THRESHOLD' &&
          snapshot.lockedCount < snapshot.config.targetParticipants
        ) {
          return {
            kind: 'THRESHOLD_NOT_REACHED',
            eventStatus: snapshot.event.status,
            batch: null,
            externalOrderRef: null,
            validationReport,
          };
        }

        // 2. Check full validation report before inserting or transitioning
        const allPassed = validationReport.every((item) => item.passed);
        if (!allPassed) {
          return {
            kind: 'VALIDATION_FAILED',
            eventStatus: snapshot.event.status,
            batch: null,
            externalOrderRef: null,
            validationReport,
          };
        }

        // 3. Final batch price already calculated via finalBatchPrice above
        // 4. Insert event_batches with unique batch_key
        const batchKey = buildBatchKey(snapshot.event.id);
        const createdBatch = await tx.insertBatch({
          eventId: snapshot.event.id,
          batchKey,
          lockedCount: batchSummary.lockedCount,
          finalTierPrice: batchSummary.unitPrice,
          placedAt: input.now,
        });

        // 5. Transition event LOCKING -> THRESHOLD_REACHED -> ORDER_PLACED
        const reachedStatus = transition(
          snapshot.event.status,
          'THRESHOLD_REACHED',
        );
        const placedStatus = transition(reachedStatus, 'ORDER_PLACED');

        await tx.transitionEventToOrderPlaced({
          eventId: snapshot.event.id,
          actorId: input.actorId,
          from: snapshot.event.status,
          via: reachedStatus as 'THRESHOLD_REACHED',
          to: placedStatus as 'ORDER_PLACED',
          batchId: createdBatch.id,
          batchKey: createdBatch.batchKey,
          lockedCount: batchSummary.lockedCount,
          finalTierPrice: batchSummary.unitPrice,
        });

        return {
          kind: 'CREATED',
          eventStatus: placedStatus,
          batch: createdBatch,
          externalOrderRef: null,
          validationReport,
          postCommit: snapshot.acceptedQuote
            ? {
                eventId: snapshot.event.id,
                batchId: createdBatch.id,
                batchKey: createdBatch.batchKey,
                restaurantId: snapshot.acceptedQuote.restaurantId,
                lockedCount: batchSummary.lockedCount,
                unitPrice: batchSummary.unitPrice,
                totalBatchPrice: batchSummary.totalBatchPrice,
                venue: snapshot.event.venue,
                deliveryTime: snapshot.event.deliveryTime,
              }
            : undefined,
        };
      });
    } catch (error: unknown) {
      // Unique constraint race fallback on event_batches(batch_key | event_id)
      if (isUniqueViolation(error)) {
        const snapshot = await deps.repository.runInTransaction((tx) =>
          tx.lockAndGetSnapshot(input.eventId),
        );
        const tiers = toPricingTiers(snapshot?.acceptedQuote?.tierPrices);
        const unitPrice = snapshot
          ? finalBatchPrice(snapshot.lockedCount, tiers).unitPrice
          : 0;
        return {
          simulated: true,
          triggered: false,
          duplicate: true,
          batch: snapshot?.existingBatch ?? null,
          externalOrderRef: snapshot?.existingOrderRef ?? null,
          eventStatus: snapshot?.event.status ?? 'ORDER_PLACED',
          validationReport: snapshot
            ? buildValidationReport(snapshot, unitPrice, input.now)
            : [],
        };
      }
      throw error;
    }

    // 6. Post-commit hooks: issue pickup passes and call simulated Swiggy adapter
    if (outcome.kind === 'CREATED' && deps.onOrderPlaced) {
      try {
        await deps.onOrderPlaced({
          eventId: input.eventId,
          actorId: input.actorId,
        });
      } catch (passErr) {
        log.error(
          { err: passErr, eventId: input.eventId },
          'Post-commit pickup pass issuance failed',
        );
      }
    }

    let externalOrderRef = outcome.externalOrderRef;
    if (
      outcome.kind === 'CREATED' &&
      outcome.postCommit &&
      deps.swiggyAdapter
    ) {
      const manifest = outcome.postCommit;
      try {
        const confirmation = await deps.swiggyAdapter.placeBatchOrder(manifest);
        externalOrderRef = confirmation.externalRef;

        await deps.repository.recordOrder({
          batchId: manifest.batchId,
          restaurantId: manifest.restaurantId,
          externalRef: confirmation.externalRef,
          status: confirmation.status,
          isSimulated: true,
        });

        deps.onBatchUpdate?.({
          simulated: true,
          eventId: manifest.eventId,
          batchId: manifest.batchId,
          batchKey: manifest.batchKey,
          externalRef: confirmation.externalRef,
          batchStatus: 'PLACED',
          deliveryStatus: confirmation.status,
          message: confirmation.message,
          updatedAt: input.now.toISOString(),
        });

        await deps.swiggyAdapter.trackDelivery(confirmation.externalRef, {
          onStatusChange: async (trackingUpdate) => {
            try {
              const mapped = mapDeliveryToBatchAndEventStatus(
                trackingUpdate.status,
              );
              await deps.repository.updateOrderStatus({
                externalRef: trackingUpdate.externalRef,
                status: trackingUpdate.status,
              });
              await deps.repository.updateBatchStatus({
                batchId: manifest.batchId,
                eventId: manifest.eventId,
                status: mapped.batchStatus,
                eventStatus: mapped.eventStatus,
              });
              deps.onBatchUpdate?.({
                simulated: true,
                eventId: manifest.eventId,
                batchId: manifest.batchId,
                batchKey: manifest.batchKey,
                externalRef: trackingUpdate.externalRef,
                batchStatus: mapped.batchStatus,
                deliveryStatus: trackingUpdate.status,
                message: trackingUpdate.message,
                updatedAt: trackingUpdate.updatedAt,
              });
            } catch (trackErr) {
              log.error(
                {
                  err: trackErr,
                  eventId: manifest.eventId,
                  batchId: manifest.batchId,
                  externalRef: trackingUpdate.externalRef,
                },
                'Failed to persist simulated delivery progression update',
              );
            }
          },
        });
      } catch (err) {
        log.error(
          { err, eventId: input.eventId, batchId: manifest.batchId },
          'Post-commit simulated Swiggy adapter call failed',
        );
      }
    }

    return {
      simulated: true,
      triggered: outcome.kind === 'CREATED',
      duplicate: outcome.kind === 'DUPLICATE',
      batch: outcome.batch,
      externalOrderRef,
      eventStatus: outcome.eventStatus,
      validationReport: outcome.validationReport,
    };
  }

  return {
    triggerManualOrder(input, options) {
      return executeAutoOrder({
        eventId: input.eventId,
        actorId: input.actorId,
        actorRole: input.actorRole,
        triggerSource: 'MANUAL',
        now: options?.now ?? new Date(),
      });
    },
    handleParticipantLocked(event, options) {
      return executeAutoOrder({
        eventId: event.eventId,
        actorId: event.userId,
        triggerSource: 'AUTO_THRESHOLD',
        now: options?.now ?? new Date(),
      });
    },
    closeAtDeadline(input, options) {
      return executeAutoOrder({
        eventId: input.eventId,
        actorId: input.actorId ?? null,
        triggerSource: 'CLOSE_AT_DEADLINE',
        now: options?.now ?? new Date(),
      });
    },
  };
}
