import type { ParticipantStatus, PaymentStatus } from '@campuspulse/shared';
import { and, eq } from 'drizzle-orm';
import type { db as defaultDb } from '../../db/client.js';
import { auditLogs, participants, payments } from '../../db/schema/index.js';

export interface PaymentRecord {
  id: string;
  participantId: string;
  amount: number;
  status: PaymentStatus;
  idempotencyKey: string;
  providerRef: string | null;
  isSimulated: boolean;
  createdAt: Date;
}

export interface CreatePendingPaymentInput {
  participantId: string;
  amount: number;
  idempotencyKey: string;
  providerRef: string;
}

export interface CompletePaymentResult {
  payment: PaymentRecord;
  participantStatus: ParticipantStatus;
  duplicateCallbackIgnored: boolean;
}

export interface PaymentsRepository {
  findById(id: string): Promise<PaymentRecord | null>;
  findByIdempotencyKey(key: string): Promise<PaymentRecord | null>;
  createPending(
    input: CreatePendingPaymentInput,
  ): Promise<{ payment: PaymentRecord; created: boolean }>;
  completePaymentTransaction(input: {
    paymentId: string;
    outcome: 'SUCCESS' | 'FAILED';
    actorId: string;
  }): Promise<CompletePaymentResult | null>;
}

export function createDrizzlePaymentsRepository(
  database: typeof defaultDb,
): PaymentsRepository {
  return {
    async findById(id: string): Promise<PaymentRecord | null> {
      const [row] = await database
        .select()
        .from(payments)
        .where(eq(payments.id, id))
        .limit(1);
      return row ?? null;
    },

    async findByIdempotencyKey(key: string): Promise<PaymentRecord | null> {
      const [row] = await database
        .select()
        .from(payments)
        .where(eq(payments.idempotencyKey, key))
        .limit(1);
      return row ?? null;
    },

    async createPending(
      input: CreatePendingPaymentInput,
    ): Promise<{ payment: PaymentRecord; created: boolean }> {
      const inserted = await database
        .insert(payments)
        .values({
          participantId: input.participantId,
          amount: input.amount,
          status: 'PENDING',
          idempotencyKey: input.idempotencyKey,
          providerRef: input.providerRef,
          isSimulated: true,
        })
        .onConflictDoNothing({ target: payments.idempotencyKey })
        .returning();

      if (inserted[0]) {
        return { payment: inserted[0], created: true };
      }

      const [existing] = await database
        .select()
        .from(payments)
        .where(eq(payments.idempotencyKey, input.idempotencyKey))
        .limit(1);

      if (!existing) {
        throw new Error('Failed to insert or retrieve idempotent payment');
      }

      return { payment: existing, created: false };
    },

    async completePaymentTransaction(input: {
      paymentId: string;
      outcome: 'SUCCESS' | 'FAILED';
      actorId: string;
    }): Promise<CompletePaymentResult | null> {
      return database.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(payments)
          .where(eq(payments.id, input.paymentId))
          .for('update')
          .limit(1);

        if (!existing) {
          return null;
        }

        const [participant] = await tx
          .select()
          .from(participants)
          .where(eq(participants.id, existing.participantId))
          .limit(1);

        if (!participant) {
          throw new Error('Associated participant record not found');
        }

        // Duplicate webhook/callback guard: ignore if already finalized
        if (existing.status !== 'PENDING') {
          return {
            payment: existing,
            participantStatus: participant.status,
            duplicateCallbackIgnored: true,
          };
        }

        const [updatedPayment] = await tx
          .update(payments)
          .set({ status: input.outcome })
          .where(
            and(eq(payments.id, existing.id), eq(payments.status, 'PENDING')),
          )
          .returning();

        if (!updatedPayment) {
          // Concurrent callback already finalized this payment
          return {
            payment: existing,
            participantStatus: participant.status,
            duplicateCallbackIgnored: true,
          };
        }

        await tx.insert(auditLogs).values({
          entity: 'payment',
          entityId: updatedPayment.id,
          action:
            input.outcome === 'SUCCESS'
              ? 'PAYMENT_SUCCEEDED'
              : 'PAYMENT_FAILED',
          actorId: input.actorId,
          metadata: {
            participantId: participant.id,
            eventId: participant.eventId,
            amount: updatedPayment.amount,
            fromStatus: existing.status,
            toStatus: updatedPayment.status,
          },
        });

        return {
          payment: updatedPayment,
          participantStatus: participant.status,
          duplicateCallbackIgnored: false,
        };
      });
    },
  };
}
