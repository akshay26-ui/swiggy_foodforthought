import type { ParticipantStatus } from '@campuspulse/shared';
import { and, eq } from 'drizzle-orm';
import type { db as defaultDb } from '../../db/client.js';
import {
  auditLogs,
  eventMenuItems,
  meals,
  participants,
} from '../../db/schema/index.js';

export interface ParticipantRecord {
  id: string;
  eventId: string;
  userId: string;
  mealId: string | null;
  status: ParticipantStatus;
}

export interface ApprovedMealInfo {
  mealId: string;
  price: number;
}

export interface ParticipantsRepository {
  findById(id: string): Promise<ParticipantRecord | null>;
  findByEventAndUser(
    eventId: string,
    userId: string,
  ): Promise<ParticipantRecord | null>;
  registerIfMissing(
    eventId: string,
    userId: string,
  ): Promise<ParticipantRecord>;
  findApprovedMeal(
    eventId: string,
    mealId: string,
  ): Promise<ApprovedMealInfo | null>;
  selectMeal(input: {
    participantId: string;
    eventId: string;
    userId: string;
    mealId: string;
  }): Promise<ParticipantRecord>;
}

export function createDrizzleParticipantsRepository(
  database: typeof defaultDb,
): ParticipantsRepository {
  return {
    async findById(id: string): Promise<ParticipantRecord | null> {
      const [row] = await database
        .select()
        .from(participants)
        .where(eq(participants.id, id))
        .limit(1);
      return row ?? null;
    },

    async findByEventAndUser(
      eventId: string,
      userId: string,
    ): Promise<ParticipantRecord | null> {
      const [row] = await database
        .select()
        .from(participants)
        .where(
          and(
            eq(participants.eventId, eventId),
            eq(participants.userId, userId),
          ),
        )
        .limit(1);
      return row ?? null;
    },

    async registerIfMissing(
      eventId: string,
      userId: string,
    ): Promise<ParticipantRecord> {
      await database
        .insert(participants)
        .values({
          eventId,
          userId,
          mealId: null,
          status: 'REGISTERED',
        })
        .onConflictDoNothing({
          target: [participants.eventId, participants.userId],
        });

      const [row] = await database
        .select()
        .from(participants)
        .where(
          and(
            eq(participants.eventId, eventId),
            eq(participants.userId, userId),
          ),
        )
        .limit(1);

      if (!row) {
        throw new Error('Failed to register participant');
      }
      return row;
    },

    async findApprovedMeal(
      eventId: string,
      mealId: string,
    ): Promise<ApprovedMealInfo | null> {
      const [row] = await database
        .select({
          mealId: meals.id,
          price: meals.price,
        })
        .from(eventMenuItems)
        .innerJoin(meals, eq(meals.id, eventMenuItems.mealId))
        .where(
          and(
            eq(eventMenuItems.eventId, eventId),
            eq(eventMenuItems.mealId, mealId),
            eq(eventMenuItems.approved, true),
          ),
        )
        .limit(1);

      return row ?? null;
    },

    async selectMeal(input: {
      participantId: string;
      eventId: string;
      userId: string;
      mealId: string;
    }): Promise<ParticipantRecord> {
      return database.transaction(async (tx) => {
        const [updated] = await tx
          .update(participants)
          .set({
            mealId: input.mealId,
            status: 'SELECTED',
          })
          .where(eq(participants.id, input.participantId))
          .returning();

        if (!updated) {
          throw new Error('Failed to update participant meal selection');
        }

        await tx.insert(auditLogs).values({
          entity: 'participant',
          entityId: updated.id,
          action: 'MEAL_SELECTED',
          actorId: input.userId,
          metadata: {
            eventId: input.eventId,
            mealId: input.mealId,
            status: 'SELECTED',
          },
        });

        return updated;
      });
    },
  };
}
