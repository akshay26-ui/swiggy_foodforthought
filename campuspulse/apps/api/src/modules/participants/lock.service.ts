import type {
  EventStatus,
  ParticipantStatus,
  PaymentStatus,
} from '@campuspulse/shared';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { db as defaultDb } from '../../db/client.js';
import {
  auditLogs,
  eventConfigs,
  events,
  participants,
  payments,
} from '../../db/schema/index.js';
import { AppError } from '../../utils/errors.js';
import type {
  DomainEventBus,
  ParticipantLockedEvent,
  ParticipantLockReason,
} from '../../utils/event-bus.js';

export interface LockSnapshot {
  participant: {
    id: string;
    eventId: string;
    userId: string;
    status: ParticipantStatus;
  };
  event: {
    id: string;
    status: EventStatus;
    selectionDeadline: Date;
  };
  payment: {
    id: string;
    participantId: string;
    status: PaymentStatus;
  } | null;
  lockedCount: number;
}

export interface LockTransactionContext {
  getSnapshot(
    participantId: string,
    paymentId?: string,
  ): Promise<LockSnapshot | null>;
  markLocked(input: {
    participantId: string;
    eventId: string;
    actorId: string;
    reason: ParticipantLockReason;
    paymentId?: string;
    entitlementRef?: string;
  }): Promise<{ lockedCount: number }>;
}

export interface LockRepository {
  runInTransaction<T>(
    fn: (tx: LockTransactionContext) => Promise<T>,
  ): Promise<T>;
}

export interface LockParticipantResult {
  locked: boolean;
  alreadyLocked: boolean;
  participantStatus: ParticipantStatus;
  lockedCount: number;
  emittedEvent: ParticipantLockedEvent | null;
}

export interface LockService {
  lockFromPayment(
    input: {
      participantId: string;
      paymentId: string;
      actorId: string;
    },
    options?: { now?: Date },
  ): Promise<LockParticipantResult>;
  lockFromSponsorEntitlement(
    input: {
      participantId: string;
      actorId: string;
      entitlementRef?: string;
    },
    options?: { now?: Date },
  ): Promise<LockParticipantResult>;
}

export function createDrizzleLockRepository(
  database: typeof defaultDb,
): LockRepository {
  return {
    async runInTransaction<T>(
      fn: (tx: LockTransactionContext) => Promise<T>,
    ): Promise<T> {
      return database.transaction(async (dbTx) => {
        const ctx: LockTransactionContext = {
          async getSnapshot(
            participantId: string,
            paymentId?: string,
          ): Promise<LockSnapshot | null> {
            const [participantRef] = await dbTx
              .select({ eventId: participants.eventId })
              .from(participants)
              .where(eq(participants.id, participantId))
              .limit(1);

            if (!participantRef) return null;

            // Lock event row first to match auto-order.service lock ordering
            // and prevent MVCC stale lockedCount snapshots under parallel locks.
            const [eventRow] = await dbTx
              .select({
                id: events.id,
                status: events.status,
                selectionDeadline: eventConfigs.selectionDeadline,
              })
              .from(events)
              .innerJoin(eventConfigs, eq(eventConfigs.eventId, events.id))
              .where(eq(events.id, participantRef.eventId))
              .for('update', { of: events })
              .limit(1);

            if (!eventRow) {
              throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
            }

            // Re-read and lock the participant row under the event lock
            const [participant] = await dbTx
              .select({
                id: participants.id,
                eventId: participants.eventId,
                userId: participants.userId,
                status: participants.status,
              })
              .from(participants)
              .where(eq(participants.id, participantId))
              .for('update')
              .limit(1);

            if (!participant) return null;

            let paymentRow: LockSnapshot['payment'] = null;
            if (paymentId) {
              const [foundPayment] = await dbTx
                .select({
                  id: payments.id,
                  participantId: payments.participantId,
                  status: payments.status,
                })
                .from(payments)
                .where(eq(payments.id, paymentId))
                .limit(1);
              paymentRow = foundPayment ?? null;
            }

            const [countRow] = await dbTx
              .select({ count: sql<number>`count(*)::int` })
              .from(participants)
              .where(
                and(
                  eq(participants.eventId, participant.eventId),
                  inArray(participants.status, ['LOCKED', 'COLLECTED']),
                ),
              );

            return {
              participant,
              event: eventRow,
              payment: paymentRow,
              lockedCount: countRow?.count ?? 0,
            };
          },

          async markLocked(input): Promise<{ lockedCount: number }> {
            const [updated] = await dbTx
              .update(participants)
              .set({ status: 'LOCKED' })
              .where(
                and(
                  eq(participants.id, input.participantId),
                  inArray(participants.status, ['REGISTERED', 'SELECTED']),
                ),
              )
              .returning({ id: participants.id });

            const [countRow] = await dbTx
              .select({ count: sql<number>`count(*)::int` })
              .from(participants)
              .where(
                and(
                  eq(participants.eventId, input.eventId),
                  inArray(participants.status, ['LOCKED', 'COLLECTED']),
                ),
              );

            if (updated) {
              await dbTx.insert(auditLogs).values({
                entity: 'participant',
                entityId: input.participantId,
                action: 'PARTICIPANT_LOCKED',
                actorId: input.actorId,
                metadata: {
                  eventId: input.eventId,
                  reason: input.reason,
                  ...(input.paymentId ? { paymentId: input.paymentId } : {}),
                  ...(input.entitlementRef
                    ? { entitlementRef: input.entitlementRef }
                    : {}),
                  lockedCount: countRow?.count ?? 0,
                },
              });
            }

            return { lockedCount: countRow?.count ?? 0 };
          },
        };

        return fn(ctx);
      });
    },
  };
}

export function createLockService(deps: {
  lockRepository: LockRepository;
  eventBus: DomainEventBus;
}): LockService {
  async function executeLock(input: {
    participantId: string;
    actorId: string;
    reason: ParticipantLockReason;
    paymentId?: string;
    entitlementRef?: string;
    now: Date;
  }): Promise<LockParticipantResult> {
    const result = await deps.lockRepository.runInTransaction(async (tx) => {
      const snapshot = await tx.getSnapshot(
        input.participantId,
        input.paymentId,
      );
      if (!snapshot) {
        throw new AppError(
          404,
          'PARTICIPANT_NOT_FOUND',
          'Participant not found',
        );
      }

      // Re-check event status inside transaction
      if (snapshot.event.status !== 'LOCKING') {
        throw new AppError(
          409,
          'EVENT_NOT_LOCKING',
          `Cannot lock participant while event status is ${snapshot.event.status}`,
        );
      }

      // Re-check selection deadline inside transaction
      if (input.now.getTime() > snapshot.event.selectionDeadline.getTime()) {
        throw new AppError(
          409,
          'DEADLINE_PASSED',
          'Cannot lock participant after the selection deadline',
        );
      }

      // Locking from payment requires a verified SUCCESS payment for this participant
      if (input.reason === 'PAYMENT_SUCCESS') {
        if (
          !snapshot.payment ||
          snapshot.payment.participantId !== snapshot.participant.id
        ) {
          throw new AppError(
            404,
            'PAYMENT_NOT_FOUND',
            'Matching payment record not found for participant',
          );
        }

        if (snapshot.payment.status !== 'SUCCESS') {
          return {
            locked: false,
            alreadyLocked: false,
            participantStatus: snapshot.participant.status,
            lockedCount: snapshot.lockedCount,
            emittedEvent: null,
          };
        }
      }

      // Idempotent guard if already LOCKED/COLLECTED
      if (
        snapshot.participant.status === 'LOCKED' ||
        snapshot.participant.status === 'COLLECTED'
      ) {
        return {
          locked: false,
          alreadyLocked: true,
          participantStatus: snapshot.participant.status,
          lockedCount: snapshot.lockedCount,
          emittedEvent: null,
        };
      }

      if (snapshot.participant.status === 'CANCELLED') {
        throw new AppError(
          409,
          'INVALID_PARTICIPANT_STATE',
          'Cannot lock a cancelled participant',
        );
      }

      const { lockedCount } = await tx.markLocked({
        participantId: snapshot.participant.id,
        eventId: snapshot.event.id,
        actorId: input.actorId,
        reason: input.reason,
        paymentId: input.paymentId,
        entitlementRef: input.entitlementRef,
      });

      const emittedEvent: ParticipantLockedEvent = {
        eventId: snapshot.event.id,
        participantId: snapshot.participant.id,
        userId: snapshot.participant.userId,
        reason: input.reason,
        ...(input.paymentId ? { paymentId: input.paymentId } : {}),
        lockedCount,
        occurredAt: input.now.toISOString(),
      };

      return {
        locked: true,
        alreadyLocked: false,
        participantStatus: 'LOCKED' as const,
        lockedCount,
        emittedEvent,
      };
    });

    // Emit internal event only AFTER transaction commits successfully
    if (result.locked && result.emittedEvent) {
      deps.eventBus.emitParticipantLocked(result.emittedEvent);
    }

    return result;
  }

  return {
    lockFromPayment(input, options) {
      return executeLock({
        participantId: input.participantId,
        paymentId: input.paymentId,
        actorId: input.actorId,
        reason: 'PAYMENT_SUCCESS',
        now: options?.now ?? new Date(),
      });
    },
    lockFromSponsorEntitlement(input, options) {
      return executeLock({
        participantId: input.participantId,
        actorId: input.actorId,
        reason: 'SPONSOR_ENTITLEMENT',
        entitlementRef: input.entitlementRef,
        now: options?.now ?? new Date(),
      });
    },
  };
}
