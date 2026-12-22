import type {
  EvaluateRescueChecklistRequest,
  RescueItem,
  UserRole,
} from '@campuspulse/shared';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { db as defaultDb } from '../../db/client.js';
import {
  auditLogs,
  events,
  meals,
  participants,
  rescueItems,
} from '../../db/schema/index.js';
import { AppError } from '../../utils/errors.js';
import { evaluateRescueEligibility } from './eligibility.js';

export const PICKUP_CLOSED_EVENT_STATUSES = [
  'RECEIVED',
  'DISTRIBUTING',
  'COMPLETED',
] as const;

export interface RescueRackRepository {
  listItems(input?: { eventId?: string }): Promise<RescueItem[]>;
  generateForEvent(input: {
    eventId: string;
    actorId: string | null;
    now: Date;
  }): Promise<{ createdCount: number; items: RescueItem[] }>;
  evaluateChecklist(input: {
    itemId: string;
    actorId: string;
    actorRole: UserRole;
    checklist: EvaluateRescueChecklistRequest;
    now: Date;
  }): Promise<{ item: RescueItem; failureReasons: string[] }>;
  claimItem(input: {
    itemId: string;
    actorId: string;
    now: Date;
  }): Promise<RescueItem>;
  disposeItem(input: {
    itemId: string;
    actorId: string;
    reason: string;
    now: Date;
  }): Promise<RescueItem>;
}

function toRescueItemDto(row: {
  item: typeof rescueItems.$inferSelect;
  eventName: string | null;
  mealName: string | null;
}): RescueItem {
  return {
    id: row.item.id,
    eventId: row.item.eventId,
    eventName: row.eventName,
    mealId: row.item.mealId,
    mealName: row.mealName,
    quantity: row.item.quantity,
    eligibilityStatus: row.item.eligibilityStatus,
    checklist: row.item.checklist ?? null,
    isSimulated: true,
    createdAt: row.item.createdAt.toISOString(),
  };
}

export function createDrizzleRescueRackRepository(
  database: typeof defaultDb,
): RescueRackRepository {
  async function loadItems(eventId?: string): Promise<RescueItem[]> {
    const rows = await database
      .select({
        item: rescueItems,
        eventName: events.name,
        mealName: meals.name,
      })
      .from(rescueItems)
      .leftJoin(events, eq(events.id, rescueItems.eventId))
      .leftJoin(meals, eq(meals.id, rescueItems.mealId))
      .where(eventId ? eq(rescueItems.eventId, eventId) : undefined)
      .orderBy(desc(rescueItems.createdAt));

    return rows.map(toRescueItemDto);
  }

  return {
    async listItems(input): Promise<RescueItem[]> {
      return loadItems(input?.eventId);
    },

    async generateForEvent(input) {
      const createdCount = await database.transaction(async (tx) => {
        const [eventRow] = await tx
          .select({ id: events.id, status: events.status })
          .from(events)
          .where(eq(events.id, input.eventId))
          .for('update')
          .limit(1);

        if (!eventRow) {
          throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
        }

        if (
          !(PICKUP_CLOSED_EVENT_STATUSES as readonly string[]).includes(
            eventRow.status,
          )
        ) {
          throw new AppError(
            409,
            'PICKUP_WINDOW_OPEN',
            `Rescue items can only be generated after batch receipt or pickup close (current status: ${eventRow.status})`,
          );
        }

        // Unclaimed meals = participants still LOCKED (never COLLECTED) grouped by meal
        const unclaimedRows = await tx
          .select({
            mealId: participants.mealId,
            quantity: sql<number>`count(*)::int`,
          })
          .from(participants)
          .where(
            and(
              eq(participants.eventId, input.eventId),
              eq(participants.status, 'LOCKED'),
            ),
          )
          .groupBy(participants.mealId);

        const existingRows = await tx
          .select({ mealId: rescueItems.mealId })
          .from(rescueItems)
          .where(eq(rescueItems.eventId, input.eventId));

        const existingMealIds = new Set(existingRows.map((r) => r.mealId));
        const toInsert = unclaimedRows.filter(
          (r) => r.quantity > 0 && !existingMealIds.has(r.mealId),
        );

        if (toInsert.length === 0) {
          return 0;
        }

        const inserted = await tx
          .insert(rescueItems)
          .values(
            toInsert.map((r) => ({
              eventId: input.eventId,
              mealId: r.mealId,
              quantity: r.quantity,
              eligibilityStatus: 'PENDING' as const,
              checklist: null,
            })),
          )
          .returning({ id: rescueItems.id });

        await tx.insert(auditLogs).values({
          entity: 'event',
          entityId: input.eventId,
          action: 'RESCUE_ITEMS_GENERATED',
          actorId: input.actorId,
          metadata: {
            createdCount: inserted.length,
            simulated: true,
            generatedAt: input.now.toISOString(),
          },
        });

        return inserted.length;
      });

      const items = await loadItems(input.eventId);
      return { createdCount, items };
    },

    async evaluateChecklist(input) {
      return database.transaction(async (tx) => {
        const [lockedItem] = await tx
          .select()
          .from(rescueItems)
          .where(eq(rescueItems.id, input.itemId))
          .for('update')
          .limit(1);

        if (!lockedItem) {
          throw new AppError(
            404,
            'RESCUE_ITEM_NOT_FOUND',
            'Rescue item not found',
          );
        }

        if (
          lockedItem.eligibilityStatus === 'CLAIMED' ||
          lockedItem.eligibilityStatus === 'DISPOSED'
        ) {
          throw new AppError(
            409,
            'INVALID_RESCUE_STATE',
            `Cannot re-evaluate checklist after item is ${lockedItem.eligibilityStatus}`,
          );
        }

        const evaluation = evaluateRescueEligibility(input.checklist);
        const existingChecklist = lockedItem.checklist;

        const checklistJson = {
          served: input.checklist.served,
          opened: input.checklist.opened,
          withinTimeTempWindow: input.checklist.withinTimeTempWindow,
          sealedAndLabelled: input.checklist.sealedAndLabelled,
          withinShelfLife: input.checklist.withinShelfLife,
          ...(evaluation.failureReasons.length > 0
            ? { reason: evaluation.failureReasons.join(' ') }
            : {}),
          ...(input.actorRole === 'ORGANISER' || input.actorRole === 'ADMIN'
            ? { organiserConfirmedBy: input.actorId }
            : existingChecklist?.organiserConfirmedBy
              ? {
                  organiserConfirmedBy: existingChecklist.organiserConfirmedBy,
                }
              : {}),
          ...(input.actorRole === 'CAPTAIN' || input.actorRole === 'ADMIN'
            ? { captainConfirmedBy: input.actorId }
            : existingChecklist?.captainConfirmedBy
              ? { captainConfirmedBy: existingChecklist.captainConfirmedBy }
              : {}),
          evaluatedAt: input.now.toISOString(),
          ...(input.checklist.notes ? { notes: input.checklist.notes } : {}),
        };

        const [updated] = await tx
          .update(rescueItems)
          .set({
            eligibilityStatus: evaluation.status,
            checklist: checklistJson,
          })
          .where(eq(rescueItems.id, lockedItem.id))
          .returning();

        if (!updated) {
          throw new Error('Failed to update rescue item checklist');
        }

        await tx.insert(auditLogs).values({
          entity: 'rescue_item',
          entityId: updated.id,
          action:
            evaluation.status === 'ELIGIBLE'
              ? 'RESCUE_ITEM_ELIGIBLE'
              : 'RESCUE_ITEM_INELIGIBLE',
          actorId: input.actorId,
          metadata: {
            eventId: updated.eventId,
            status: evaluation.status,
            checklist: checklistJson,
            failureReasons: evaluation.failureReasons,
            simulated: true,
          },
        });

        const [meta] = await tx
          .select({ eventName: events.name, mealName: meals.name })
          .from(rescueItems)
          .leftJoin(events, eq(events.id, rescueItems.eventId))
          .leftJoin(meals, eq(meals.id, rescueItems.mealId))
          .where(eq(rescueItems.id, updated.id))
          .limit(1);

        return {
          item: toRescueItemDto({
            item: updated,
            eventName: meta?.eventName ?? null,
            mealName: meta?.mealName ?? null,
          }),
          failureReasons: evaluation.failureReasons,
        };
      });
    },

    async claimItem(input): Promise<RescueItem> {
      return database.transaction(async (tx) => {
        const [lockedItem] = await tx
          .select()
          .from(rescueItems)
          .where(eq(rescueItems.id, input.itemId))
          .for('update')
          .limit(1);

        if (!lockedItem) {
          throw new AppError(
            404,
            'RESCUE_ITEM_NOT_FOUND',
            'Rescue item not found',
          );
        }

        // Hard safety invariant: never allow CLAIMED without a checklist record
        if (!lockedItem.checklist) {
          throw new AppError(
            409,
            'CHECKLIST_REQUIRED',
            'Cannot claim prepared food without a completed eligibility checklist record.',
          );
        }

        if (lockedItem.eligibilityStatus !== 'ELIGIBLE') {
          throw new AppError(
            409,
            'NOT_ELIGIBLE',
            `Only ELIGIBLE items can be claimed (current status: ${lockedItem.eligibilityStatus}).`,
          );
        }

        const [updated] = await tx
          .update(rescueItems)
          .set({ eligibilityStatus: 'CLAIMED' })
          .where(
            and(
              eq(rescueItems.id, lockedItem.id),
              eq(rescueItems.eligibilityStatus, 'ELIGIBLE'),
            ),
          )
          .returning();

        if (!updated) {
          throw new AppError(
            409,
            'NOT_ELIGIBLE',
            'Item was already claimed or changed state.',
          );
        }

        await tx.insert(auditLogs).values({
          entity: 'rescue_item',
          entityId: updated.id,
          action: 'RESCUE_ITEM_CLAIMED',
          actorId: input.actorId,
          metadata: {
            eventId: updated.eventId,
            status: 'CLAIMED',
            is_simulated: true,
            simulated: true,
            claimedAt: input.now.toISOString(),
          },
        });

        const [meta] = await tx
          .select({ eventName: events.name, mealName: meals.name })
          .from(rescueItems)
          .leftJoin(events, eq(events.id, rescueItems.eventId))
          .leftJoin(meals, eq(meals.id, rescueItems.mealId))
          .where(eq(rescueItems.id, updated.id))
          .limit(1);

        return toRescueItemDto({
          item: updated,
          eventName: meta?.eventName ?? null,
          mealName: meta?.mealName ?? null,
        });
      });
    },

    async disposeItem(input): Promise<RescueItem> {
      return database.transaction(async (tx) => {
        const [lockedItem] = await tx
          .select()
          .from(rescueItems)
          .where(eq(rescueItems.id, input.itemId))
          .for('update')
          .limit(1);

        if (!lockedItem) {
          throw new AppError(
            404,
            'RESCUE_ITEM_NOT_FOUND',
            'Rescue item not found',
          );
        }

        // Hard safety invariant: never allow DISPOSED without a checklist record
        if (!lockedItem.checklist) {
          throw new AppError(
            409,
            'CHECKLIST_REQUIRED',
            'Cannot mark prepared food as DISPOSED without a completed eligibility checklist record.',
          );
        }

        if (
          lockedItem.eligibilityStatus === 'CLAIMED' ||
          lockedItem.eligibilityStatus === 'DISPOSED'
        ) {
          throw new AppError(
            409,
            'INVALID_RESCUE_STATE',
            `Cannot dispose item while status is ${lockedItem.eligibilityStatus}.`,
          );
        }

        const [updated] = await tx
          .update(rescueItems)
          .set({ eligibilityStatus: 'DISPOSED' })
          .where(
            and(
              eq(rescueItems.id, lockedItem.id),
              inArray(rescueItems.eligibilityStatus, [
                'ELIGIBLE',
                'INELIGIBLE',
              ]),
            ),
          )
          .returning();

        if (!updated) {
          throw new AppError(
            409,
            'INVALID_RESCUE_STATE',
            'Item state changed concurrently.',
          );
        }

        await tx.insert(auditLogs).values({
          entity: 'rescue_item',
          entityId: updated.id,
          action: 'RESCUE_ITEM_DISPOSED',
          actorId: input.actorId,
          metadata: {
            eventId: updated.eventId,
            status: 'DISPOSED',
            reason: input.reason,
            simulated: true,
            disposedAt: input.now.toISOString(),
          },
        });

        const [meta] = await tx
          .select({ eventName: events.name, mealName: meals.name })
          .from(rescueItems)
          .leftJoin(events, eq(events.id, rescueItems.eventId))
          .leftJoin(meals, eq(meals.id, rescueItems.mealId))
          .where(eq(rescueItems.id, updated.id))
          .limit(1);

        return toRescueItemDto({
          item: updated,
          eventName: meta?.eventName ?? null,
          mealName: meta?.mealName ?? null,
        });
      });
    },
  };
}
