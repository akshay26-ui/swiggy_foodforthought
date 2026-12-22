import type { RfqPayload } from '@campuspulse/shared';
import { eq } from 'drizzle-orm';
import type { db as defaultDb } from '../../db/client.js';
import { rfqs } from '../../db/schema/index.js';

export interface StoredRfqRecord {
  id: string;
  eventId: string;
  payload: RfqPayload;
  isSimulated: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface RfqRepository {
  upsertByEventId(
    eventId: string,
    payload: RfqPayload,
  ): Promise<StoredRfqRecord>;
  findByEventId(eventId: string): Promise<StoredRfqRecord | null>;
}

export function createDrizzleRfqRepository(
  database: typeof defaultDb,
): RfqRepository {
  return {
    async upsertByEventId(
      eventId: string,
      payload: RfqPayload,
    ): Promise<StoredRfqRecord> {
      const [row] = await database
        .insert(rfqs)
        .values({
          eventId,
          payload,
          isSimulated: true,
        })
        .onConflictDoUpdate({
          target: rfqs.eventId,
          set: {
            payload,
            isSimulated: true,
            updatedAt: new Date(),
          },
        })
        .returning();

      if (!row) {
        throw new Error('Failed to upsert RFQ');
      }
      return row;
    },

    async findByEventId(eventId: string): Promise<StoredRfqRecord | null> {
      const [row] = await database
        .select()
        .from(rfqs)
        .where(eq(rfqs.eventId, eventId))
        .limit(1);

      return row ?? null;
    },
  };
}
