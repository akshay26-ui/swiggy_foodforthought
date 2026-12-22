import type { PickupPassStatus } from '@campuspulse/shared';
import { and, eq } from 'drizzle-orm';
import type { db as defaultDb } from '../../db/client.js';
import {
  auditLogs,
  eventCaptains,
  meals,
  participants,
  pickupPasses,
  pickupRecords,
} from '../../db/schema/index.js';
import type { PickupPassRecord } from './passes.repository.js';

export interface PickupRecordRow {
  id: string;
  passId: string;
  captainId: string;
  scannedAt: Date;
}

export interface ScanSnapshot {
  pass: PickupPassRecord;
  isCaptainAssignedToPassEvent: boolean;
  mealName: string | null;
  existingRecord: PickupRecordRow | null;
}

export interface ScanTransactionContext {
  lockPassAndGetSnapshot(input: {
    passId: string;
    captainId: string;
  }): Promise<ScanSnapshot | null>;
  consumePassAndRecordPickup(input: {
    passId: string;
    participantId: string;
    eventId: string;
    captainId: string;
    scannedAt: Date;
  }): Promise<
    | { ok: true; pass: PickupPassRecord; record: PickupRecordRow }
    | { ok: false; existingRecord: PickupRecordRow | null }
  >;
}

export interface ScanRepository {
  runInTransaction<T>(
    fn: (tx: ScanTransactionContext) => Promise<T>,
  ): Promise<T>;
  recordDuplicateAttempt?(input: {
    passId: string;
    eventId: string;
    captainId: string;
    attemptedAt: Date;
    priorCaptainId: string | null;
    priorCollectedAt: string | null;
  }): Promise<void>;
}

export function createDrizzleScanRepository(
  database: typeof defaultDb,
): ScanRepository {
  return {
    async runInTransaction<T>(
      fn: (tx: ScanTransactionContext) => Promise<T>,
    ): Promise<T> {
      return database.transaction(async (dbTx) => {
        const ctx: ScanTransactionContext = {
          async lockPassAndGetSnapshot(input): Promise<ScanSnapshot | null> {
            const [passRow] = await dbTx
              .select()
              .from(pickupPasses)
              .where(eq(pickupPasses.id, input.passId))
              .for('update')
              .limit(1);

            if (!passRow) return null;

            const [assignment] = await dbTx
              .select({ id: eventCaptains.id })
              .from(eventCaptains)
              .where(
                and(
                  eq(eventCaptains.eventId, passRow.eventId),
                  eq(eventCaptains.captainId, input.captainId),
                ),
              )
              .limit(1);

            const [participantRow] = await dbTx
              .select({ mealName: meals.name })
              .from(participants)
              .leftJoin(meals, eq(meals.id, participants.mealId))
              .where(eq(participants.id, passRow.participantId))
              .limit(1);

            const [existingRecord] = await dbTx
              .select()
              .from(pickupRecords)
              .where(eq(pickupRecords.passId, passRow.id))
              .limit(1);

            return {
              pass: passRow,
              isCaptainAssignedToPassEvent: Boolean(assignment),
              mealName: participantRow?.mealName ?? null,
              existingRecord: existingRecord ?? null,
            };
          },

          async consumePassAndRecordPickup(input) {
            // Conditional single-use transition: ACTIVE -> USED
            const [updatedPass] = await dbTx
              .update(pickupPasses)
              .set({ status: 'USED' as PickupPassStatus })
              .where(
                and(
                  eq(pickupPasses.id, input.passId),
                  eq(pickupPasses.status, 'ACTIVE'),
                ),
              )
              .returning();

            if (!updatedPass) {
              const [existingRecord] = await dbTx
                .select()
                .from(pickupRecords)
                .where(eq(pickupRecords.passId, input.passId))
                .limit(1);
              return { ok: false, existingRecord: existingRecord ?? null };
            }

            await dbTx
              .update(participants)
              .set({ status: 'COLLECTED' })
              .where(eq(participants.id, input.participantId));

            const [record] = await dbTx
              .insert(pickupRecords)
              .values({
                passId: input.passId,
                captainId: input.captainId,
                scannedAt: input.scannedAt,
              })
              .returning();

            if (!record) {
              throw new Error('Failed to insert pickup record');
            }

            await dbTx.insert(auditLogs).values({
              entity: 'pickup_pass',
              entityId: updatedPass.id,
              action: 'PICKUP_COLLECTED',
              actorId: input.captainId,
              metadata: {
                eventId: input.eventId,
                participantId: input.participantId,
                recordId: record.id,
                captainId: input.captainId,
                scannedAt: record.scannedAt.toISOString(),
                simulated: true,
              },
            });

            return { ok: true, pass: updatedPass, record };
          },
        };

        return fn(ctx);
      });
    },

    async recordDuplicateAttempt(input): Promise<void> {
      await database.insert(auditLogs).values({
        entity: 'pickup_pass',
        entityId: input.passId,
        action: 'PICKUP_DUPLICATE_ATTEMPT',
        actorId: input.captainId,
        metadata: {
          eventId: input.eventId,
          captainId: input.captainId,
          attemptedAt: input.attemptedAt.toISOString(),
          priorCaptainId: input.priorCaptainId,
          priorCollectedAt: input.priorCollectedAt,
          simulated: true,
        },
      });
    },
  };
}
