import type { EventStatus, PickupPassStatus } from '@campuspulse/shared';
import { and, desc, eq, inArray } from 'drizzle-orm';
import type { db as defaultDb } from '../../db/client.js';
import {
  auditLogs,
  events,
  meals,
  participants,
  pickupPasses,
} from '../../db/schema/index.js';
import { AppError } from '../../utils/errors.js';

export const ORDER_PLACED_EVENT_STATUSES: readonly EventStatus[] = [
  'ORDER_PLACED',
  'IN_TRANSIT',
  'RECEIVED',
  'DISTRIBUTING',
];

export interface PickupPassRecord {
  id: string;
  participantId: string;
  eventId: string;
  tokenHash: string;
  status: PickupPassStatus;
  createdAt: Date;
}

export interface EnrichedPickupPass {
  pass: PickupPassRecord;
  eventName: string | null;
  mealName: string | null;
}

export interface PassesRepository {
  issueForParticipantIfEligible(input: {
    participantId: string;
    eventId: string;
    tokenHash: string;
    actorId: string | null;
  }): Promise<PickupPassRecord | null>;
  issueForEventLockedParticipants(input: {
    eventId: string;
    createTokenHash: () => string;
    actorId: string | null;
  }): Promise<PickupPassRecord[]>;
  findActiveByUser(input: {
    userId: string;
    eventId?: string;
  }): Promise<EnrichedPickupPass | null>;
  regenerateForUser(input: {
    userId: string;
    eventId: string;
    tokenHash: string;
  }): Promise<{
    pass: EnrichedPickupPass;
    revokedPassIds: string[];
  }>;
}

export function createDrizzlePassesRepository(
  database: typeof defaultDb,
): PassesRepository {
  return {
    async issueForParticipantIfEligible(
      input,
    ): Promise<PickupPassRecord | null> {
      return database.transaction(async (tx) => {
        const [eventRow] = await tx
          .select({ id: events.id, status: events.status })
          .from(events)
          .where(eq(events.id, input.eventId))
          .limit(1);

        if (
          !eventRow ||
          !ORDER_PLACED_EVENT_STATUSES.includes(eventRow.status)
        ) {
          return null;
        }

        const [participant] = await tx
          .select({
            id: participants.id,
            status: participants.status,
            eventId: participants.eventId,
          })
          .from(participants)
          .where(
            and(
              eq(participants.id, input.participantId),
              eq(participants.eventId, input.eventId),
            ),
          )
          .for('update')
          .limit(1);

        if (!participant || participant.status !== 'LOCKED') {
          return null;
        }

        const [existingActive] = await tx
          .select()
          .from(pickupPasses)
          .where(
            and(
              eq(pickupPasses.participantId, participant.id),
              eq(pickupPasses.status, 'ACTIVE'),
            ),
          )
          .limit(1);

        if (existingActive) {
          return existingActive;
        }

        const [created] = await tx
          .insert(pickupPasses)
          .values({
            participantId: participant.id,
            eventId: participant.eventId,
            tokenHash: input.tokenHash,
            status: 'ACTIVE',
          })
          .returning();

        if (!created) {
          throw new Error('Failed to insert pickup pass');
        }

        await tx.insert(auditLogs).values({
          entity: 'pickup_pass',
          entityId: created.id,
          action: 'PICKUP_PASS_ISSUED',
          actorId: input.actorId,
          metadata: {
            eventId: created.eventId,
            participantId: created.participantId,
          },
        });

        return created;
      });
    },

    async issueForEventLockedParticipants(input): Promise<PickupPassRecord[]> {
      return database.transaction(async (tx) => {
        const [eventRow] = await tx
          .select({ id: events.id, status: events.status })
          .from(events)
          .where(eq(events.id, input.eventId))
          .limit(1);

        if (
          !eventRow ||
          !ORDER_PLACED_EVENT_STATUSES.includes(eventRow.status)
        ) {
          return [];
        }

        const lockedParticipants = await tx
          .select({ id: participants.id })
          .from(participants)
          .where(
            and(
              eq(participants.eventId, input.eventId),
              eq(participants.status, 'LOCKED'),
            ),
          );

        if (lockedParticipants.length === 0) {
          return [];
        }

        const existingPasses = await tx
          .select({ participantId: pickupPasses.participantId })
          .from(pickupPasses)
          .where(
            and(
              eq(pickupPasses.eventId, input.eventId),
              inArray(pickupPasses.status, ['ACTIVE', 'USED']),
            ),
          );

        const existingSet = new Set(existingPasses.map((p) => p.participantId));
        const missing = lockedParticipants.filter(
          (p) => !existingSet.has(p.id),
        );

        if (missing.length === 0) {
          return [];
        }

        const inserted = await tx
          .insert(pickupPasses)
          .values(
            missing.map((p) => ({
              participantId: p.id,
              eventId: input.eventId,
              tokenHash: input.createTokenHash(),
              status: 'ACTIVE' as const,
            })),
          )
          .onConflictDoNothing()
          .returning();

        if (inserted.length > 0) {
          await tx.insert(auditLogs).values(
            inserted.map((pass) => ({
              entity: 'pickup_pass',
              entityId: pass.id,
              action: 'PICKUP_PASS_ISSUED',
              actorId: input.actorId,
              metadata: {
                eventId: pass.eventId,
                participantId: pass.participantId,
              },
            })),
          );
        }

        return inserted;
      });
    },

    async findActiveByUser(input): Promise<EnrichedPickupPass | null> {
      const conditions = [
        eq(participants.userId, input.userId),
        inArray(pickupPasses.status, ['ACTIVE', 'USED']),
      ];
      if (input.eventId) {
        conditions.push(eq(pickupPasses.eventId, input.eventId));
      }

      const [row] = await database
        .select({
          pass: pickupPasses,
          eventName: events.name,
          mealName: meals.name,
        })
        .from(pickupPasses)
        .innerJoin(
          participants,
          eq(participants.id, pickupPasses.participantId),
        )
        .innerJoin(events, eq(events.id, pickupPasses.eventId))
        .leftJoin(meals, eq(meals.id, participants.mealId))
        .where(and(...conditions))
        .orderBy(desc(pickupPasses.createdAt))
        .limit(1);

      return row ?? null;
    },

    async regenerateForUser(input): Promise<{
      pass: EnrichedPickupPass;
      revokedPassIds: string[];
    }> {
      return database.transaction(async (tx) => {
        const [participantRow] = await tx
          .select({
            id: participants.id,
            status: participants.status,
            eventId: participants.eventId,
            eventName: events.name,
            eventStatus: events.status,
            mealName: meals.name,
          })
          .from(participants)
          .innerJoin(events, eq(events.id, participants.eventId))
          .leftJoin(meals, eq(meals.id, participants.mealId))
          .where(
            and(
              eq(participants.userId, input.userId),
              eq(participants.eventId, input.eventId),
            ),
          )
          .for('update', { of: participants })
          .limit(1);

        if (!participantRow) {
          throw new AppError(
            404,
            'PARTICIPANT_NOT_FOUND',
            'You are not registered for this event',
          );
        }

        if (participantRow.status !== 'LOCKED') {
          throw new AppError(
            409,
            'PASS_NOT_ELIGIBLE',
            `Cannot issue pass while participant status is ${participantRow.status}`,
          );
        }

        if (!ORDER_PLACED_EVENT_STATUSES.includes(participantRow.eventStatus)) {
          throw new AppError(
            409,
            'ORDER_NOT_PLACED',
            'Pickup pass is issued only after the event order is placed',
          );
        }

        // Revoke any existing ACTIVE pass for this participant before issuing the new one
        const revoked = await tx
          .update(pickupPasses)
          .set({ status: 'REVOKED' })
          .where(
            and(
              eq(pickupPasses.participantId, participantRow.id),
              eq(pickupPasses.status, 'ACTIVE'),
            ),
          )
          .returning({ id: pickupPasses.id });

        const [created] = await tx
          .insert(pickupPasses)
          .values({
            participantId: participantRow.id,
            eventId: participantRow.eventId,
            tokenHash: input.tokenHash,
            status: 'ACTIVE',
          })
          .returning();

        if (!created) {
          throw new Error('Failed to create regenerated pickup pass');
        }

        await tx.insert(auditLogs).values({
          entity: 'pickup_pass',
          entityId: created.id,
          action: 'PICKUP_PASS_REGENERATED',
          actorId: input.userId,
          metadata: {
            eventId: created.eventId,
            participantId: created.participantId,
            revokedPassIds: revoked.map((r) => r.id),
          },
        });

        return {
          pass: {
            pass: created,
            eventName: participantRow.eventName,
            mealName: participantRow.mealName,
          },
          revokedPassIds: revoked.map((r) => r.id),
        };
      });
    },
  };
}
