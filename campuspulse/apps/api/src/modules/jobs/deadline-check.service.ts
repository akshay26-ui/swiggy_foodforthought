import type {
  DeadlineCheckJobResult,
  DeadlineEventOutcome,
  EventStatus,
} from '@campuspulse/shared';
import { and, eq, inArray, lte, sql } from 'drizzle-orm';
import type { db as defaultDb } from '../../db/client.js';
import {
  auditLogs,
  eventConfigs,
  events,
  participants,
  payments,
} from '../../db/schema/index.js';
import { logger, type Logger } from '../../utils/logger.js';
import { transition } from '../events/state-machine.js';
import type { AutoOrderService } from '../orders/auto-order.service.js';

export const MINIMUM_THRESHOLD_NOT_MET_REASON =
  'Minimum threshold not met' as const;

export interface ExpiredLockingEvent {
  eventId: string;
  lockedCount: number;
  minThreshold: number;
}

export interface CloseBelowThresholdResult {
  closed: boolean;
  alreadyClosed: boolean;
  refundedCount: number;
}

export interface DeadlineCheckRepository {
  findExpiredLockingEvents(now: Date): Promise<ExpiredLockingEvent[]>;
  closeBelowThresholdAndRefund(input: {
    eventId: string;
    actorId: string | null;
    reason: string;
    now: Date;
  }): Promise<CloseBelowThresholdResult>;
}

export function createDrizzleDeadlineCheckRepository(
  database: typeof defaultDb,
): DeadlineCheckRepository {
  return {
    async findExpiredLockingEvents(now: Date): Promise<ExpiredLockingEvent[]> {
      const rows = await database
        .select({
          eventId: events.id,
          minThreshold: eventConfigs.minThreshold,
          lockedCount: sql<number>`coalesce(
            (
              select count(*)::int
              from ${participants}
              where ${participants.eventId} = ${events.id}
                and ${participants.status} in ('LOCKED', 'COLLECTED')
            ),
            0
          )`,
        })
        .from(events)
        .innerJoin(eventConfigs, eq(eventConfigs.eventId, events.id))
        .where(
          and(
            eq(events.status, 'LOCKING'),
            lte(eventConfigs.selectionDeadline, now),
          ),
        );

      return rows;
    },

    async closeBelowThresholdAndRefund(
      input,
    ): Promise<CloseBelowThresholdResult> {
      return database.transaction(async (dbTx) => {
        const [lockedEvent] = await dbTx
          .select({
            id: events.id,
            status: events.status,
          })
          .from(events)
          .where(eq(events.id, input.eventId))
          .for('update')
          .limit(1);

        if (!lockedEvent) {
          return { closed: false, alreadyClosed: true, refundedCount: 0 };
        }

        if (lockedEvent.status === 'CLOSED_BELOW_THRESHOLD') {
          return { closed: false, alreadyClosed: true, refundedCount: 0 };
        }

        if (lockedEvent.status !== 'LOCKING') {
          return { closed: false, alreadyClosed: true, refundedCount: 0 };
        }

        const nextStatus: EventStatus = transition(
          lockedEvent.status,
          'CLOSED_BELOW_THRESHOLD',
        );

        await dbTx
          .update(events)
          .set({ status: nextStatus })
          .where(eq(events.id, lockedEvent.id));

        const eventParticipants = await dbTx
          .select({ id: participants.id })
          .from(participants)
          .where(eq(participants.eventId, lockedEvent.id));

        const participantIds = eventParticipants.map((p) => p.id);
        let refundedPayments: Array<{
          id: string;
          participantId: string;
          amount: number;
          providerRef: string | null;
        }> = [];

        if (participantIds.length > 0) {
          refundedPayments = await dbTx
            .update(payments)
            .set({
              status: 'REFUNDED',
              isSimulated: true,
            })
            .where(
              and(
                inArray(payments.participantId, participantIds),
                eq(payments.status, 'SUCCESS'),
              ),
            )
            .returning({
              id: payments.id,
              participantId: payments.participantId,
              amount: payments.amount,
              providerRef: payments.providerRef,
            });
        }

        await dbTx.insert(auditLogs).values({
          entity: 'event',
          entityId: lockedEvent.id,
          action: 'EVENT_CLOSED_BELOW_THRESHOLD',
          actorId: input.actorId,
          metadata: {
            from: lockedEvent.status,
            to: nextStatus,
            refundedCount: refundedPayments.length,
            reason: input.reason,
            simulated: true,
            closedAt: input.now.toISOString(),
          },
        });

        if (refundedPayments.length > 0) {
          await dbTx.insert(auditLogs).values(
            refundedPayments.map((payment) => ({
              entity: 'payment',
              entityId: payment.id,
              action: 'SIMULATED_REFUND_CREATED',
              actorId: input.actorId,
              metadata: {
                eventId: lockedEvent.id,
                participantId: payment.participantId,
                amount: payment.amount,
                previousProviderRef: payment.providerRef,
                status: 'REFUNDED',
                is_simulated: true,
                simulated: true,
                reason: input.reason,
                refundedAt: input.now.toISOString(),
              },
            })),
          );
        }

        return {
          closed: true,
          alreadyClosed: false,
          refundedCount: refundedPayments.length,
        };
      });
    },
  };
}

export interface DeadlineCheckService {
  runDeadlineCheck(
    actorId?: string | null,
    options?: { now?: Date },
  ): Promise<DeadlineCheckJobResult>;
}

export function createDeadlineCheckService(deps: {
  repository: DeadlineCheckRepository;
  autoOrderService: Pick<AutoOrderService, 'closeAtDeadline'>;
  log?: Logger;
}): DeadlineCheckService {
  const log = deps.log ?? logger;
  let inFlight = false;

  return {
    async runDeadlineCheck(
      actorId = null,
      options?: { now?: Date },
    ): Promise<DeadlineCheckJobResult> {
      const now = options?.now ?? new Date();

      if (inFlight) {
        log.debug('Skipped overlapping deadline check tick');
        return {
          simulated: true,
          checkedAt: now.toISOString(),
          processedCount: 0,
          outcomes: [],
        };
      }

      inFlight = true;
      try {
        const expiredEvents =
          await deps.repository.findExpiredLockingEvents(now);
        const outcomes: DeadlineEventOutcome[] = [];

        for (const item of expiredEvents) {
          if (item.lockedCount >= item.minThreshold) {
            const batchResult = await deps.autoOrderService.closeAtDeadline(
              { eventId: item.eventId, actorId },
              { now },
            );

            if (batchResult.triggered) {
              outcomes.push({
                eventId: item.eventId,
                lockedCount: item.lockedCount,
                minThreshold: item.minThreshold,
                action: 'BATCH_TRIGGERED',
                refundedCount: 0,
                refundReason: null,
                finalTierPrice: batchResult.batch?.finalTierPrice ?? null,
                batchKey: batchResult.batch?.batchKey ?? null,
                validationReport: batchResult.validationReport,
              });
            } else if (batchResult.duplicate) {
              outcomes.push({
                eventId: item.eventId,
                lockedCount: item.lockedCount,
                minThreshold: item.minThreshold,
                action: 'DUPLICATE_BATCH',
                refundedCount: 0,
                refundReason: null,
                finalTierPrice: batchResult.batch?.finalTierPrice ?? null,
                batchKey: batchResult.batch?.batchKey ?? null,
                validationReport: batchResult.validationReport,
              });
            } else {
              outcomes.push({
                eventId: item.eventId,
                lockedCount: item.lockedCount,
                minThreshold: item.minThreshold,
                action: 'BATCH_VALIDATION_FAILED',
                refundedCount: 0,
                refundReason: null,
                finalTierPrice: null,
                batchKey: null,
                validationReport: batchResult.validationReport,
              });
            }
          } else {
            const closeResult =
              await deps.repository.closeBelowThresholdAndRefund({
                eventId: item.eventId,
                actorId,
                reason: MINIMUM_THRESHOLD_NOT_MET_REASON,
                now,
              });

            outcomes.push({
              eventId: item.eventId,
              lockedCount: item.lockedCount,
              minThreshold: item.minThreshold,
              action: closeResult.alreadyClosed
                ? 'ALREADY_CLOSED'
                : 'CLOSED_BELOW_THRESHOLD',
              refundedCount: closeResult.refundedCount,
              refundReason: closeResult.closed
                ? MINIMUM_THRESHOLD_NOT_MET_REASON
                : null,
              finalTierPrice: null,
              batchKey: null,
            });
          }
        }

        return {
          simulated: true,
          checkedAt: now.toISOString(),
          processedCount: outcomes.length,
          outcomes,
        };
      } finally {
        inFlight = false;
      }
    },
  };
}
