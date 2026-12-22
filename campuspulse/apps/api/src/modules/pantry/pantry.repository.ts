import type {
  CreatePantryItemRequest,
  PantryGroupResponse,
  PantryGroupSummary,
  PantryItem,
  ReconcileShelfStableSurplusRequest,
  UpdatePantryItemRequest,
} from '@campuspulse/shared';
import { and, asc, eq } from 'drizzle-orm';
import type { db as defaultDb } from '../../db/client.js';
import { auditLogs, pantryGroups, pantryItems } from '../../db/schema/index.js';
import { AppError } from '../../utils/errors.js';

export function isItemLowStock(
  quantity: number,
  reorderPoint: number,
): boolean {
  return quantity <= reorderPoint;
}

function toPantryItemDto(row: typeof pantryItems.$inferSelect): PantryItem {
  return {
    id: row.id,
    groupId: row.groupId,
    name: row.name,
    quantity: row.quantity,
    reorderPoint: row.reorderPoint,
    unit: row.unit,
    lowStock: isItemLowStock(row.quantity, row.reorderPoint),
  };
}

export interface PantryRepository {
  listGroups(): Promise<PantryGroupSummary[]>;
  getGroupWithItems(groupId: string): Promise<PantryGroupResponse | null>;
  createItem(input: {
    groupId: string;
    body: CreatePantryItemRequest;
    actorId: string;
  }): Promise<PantryItem>;
  updateItem(input: {
    groupId: string;
    itemId: string;
    body: UpdatePantryItemRequest;
    actorId: string;
  }): Promise<PantryItem>;
  deleteItem(input: {
    groupId: string;
    itemId: string;
    actorId: string;
  }): Promise<void>;
  recordConsumption(input: {
    groupId: string;
    itemId: string;
    quantity: number;
    notes?: string;
    actorId: string;
    now: Date;
  }): Promise<PantryItem>;
  reconcileShelfStableSurplus(input: {
    groupId: string;
    body: ReconcileShelfStableSurplusRequest;
    actorId: string;
    now: Date;
  }): Promise<PantryItem>;
}

export function createDrizzlePantryRepository(
  database: typeof defaultDb,
): PantryRepository {
  return {
    async listGroups(): Promise<PantryGroupSummary[]> {
      return database
        .select({
          id: pantryGroups.id,
          name: pantryGroups.name,
          ownerId: pantryGroups.ownerId,
        })
        .from(pantryGroups)
        .orderBy(asc(pantryGroups.name));
    },

    async getGroupWithItems(
      groupId: string,
    ): Promise<PantryGroupResponse | null> {
      const [group] = await database
        .select()
        .from(pantryGroups)
        .where(eq(pantryGroups.id, groupId))
        .limit(1);

      if (!group) return null;

      const items = await database
        .select()
        .from(pantryItems)
        .where(eq(pantryItems.groupId, groupId))
        .orderBy(asc(pantryItems.name));

      return {
        id: group.id,
        name: group.name,
        ownerId: group.ownerId,
        items: items.map(toPantryItemDto),
      };
    },

    async createItem(input): Promise<PantryItem> {
      return database.transaction(async (tx) => {
        const [group] = await tx
          .select({ id: pantryGroups.id })
          .from(pantryGroups)
          .where(eq(pantryGroups.id, input.groupId))
          .limit(1);

        if (!group) {
          throw new AppError(
            404,
            'PANTRY_GROUP_NOT_FOUND',
            'Pantry group not found',
          );
        }

        const [created] = await tx
          .insert(pantryItems)
          .values({
            groupId: input.groupId,
            name: input.body.name,
            quantity: input.body.quantity,
            reorderPoint: input.body.reorderPoint,
            unit: input.body.unit,
          })
          .returning();

        if (!created) {
          throw new Error('Failed to insert pantry item');
        }

        await tx.insert(auditLogs).values({
          entity: 'pantry_item',
          entityId: created.id,
          action: 'PANTRY_ITEM_CREATED',
          actorId: input.actorId,
          metadata: {
            groupId: created.groupId,
            name: created.name,
            quantity: created.quantity,
            reorderPoint: created.reorderPoint,
          },
        });

        return toPantryItemDto(created);
      });
    },

    async updateItem(input): Promise<PantryItem> {
      return database.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(pantryItems)
          .where(
            and(
              eq(pantryItems.id, input.itemId),
              eq(pantryItems.groupId, input.groupId),
            ),
          )
          .for('update')
          .limit(1);

        if (!existing) {
          throw new AppError(
            404,
            'PANTRY_ITEM_NOT_FOUND',
            'Pantry item not found',
          );
        }

        const [updated] = await tx
          .update(pantryItems)
          .set({
            ...(input.body.name !== undefined ? { name: input.body.name } : {}),
            ...(input.body.quantity !== undefined
              ? { quantity: input.body.quantity }
              : {}),
            ...(input.body.reorderPoint !== undefined
              ? { reorderPoint: input.body.reorderPoint }
              : {}),
            ...(input.body.unit !== undefined ? { unit: input.body.unit } : {}),
          })
          .where(eq(pantryItems.id, existing.id))
          .returning();

        if (!updated) {
          throw new Error('Failed to update pantry item');
        }

        await tx.insert(auditLogs).values({
          entity: 'pantry_item',
          entityId: updated.id,
          action: 'PANTRY_ITEM_UPDATED',
          actorId: input.actorId,
          metadata: {
            groupId: updated.groupId,
            before: {
              quantity: existing.quantity,
              reorderPoint: existing.reorderPoint,
            },
            after: {
              quantity: updated.quantity,
              reorderPoint: updated.reorderPoint,
            },
          },
        });

        return toPantryItemDto(updated);
      });
    },

    async deleteItem(input): Promise<void> {
      await database.transaction(async (tx) => {
        const [deleted] = await tx
          .delete(pantryItems)
          .where(
            and(
              eq(pantryItems.id, input.itemId),
              eq(pantryItems.groupId, input.groupId),
            ),
          )
          .returning();

        if (!deleted) {
          throw new AppError(
            404,
            'PANTRY_ITEM_NOT_FOUND',
            'Pantry item not found',
          );
        }

        await tx.insert(auditLogs).values({
          entity: 'pantry_item',
          entityId: deleted.id,
          action: 'PANTRY_ITEM_DELETED',
          actorId: input.actorId,
          metadata: {
            groupId: deleted.groupId,
            name: deleted.name,
          },
        });
      });
    },

    async recordConsumption(input): Promise<PantryItem> {
      return database.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(pantryItems)
          .where(
            and(
              eq(pantryItems.id, input.itemId),
              eq(pantryItems.groupId, input.groupId),
            ),
          )
          .for('update')
          .limit(1);

        if (!existing) {
          throw new AppError(
            404,
            'PANTRY_ITEM_NOT_FOUND',
            'Pantry item not found',
          );
        }

        if (existing.quantity < input.quantity) {
          throw new AppError(
            409,
            'INSUFFICIENT_STOCK',
            `Cannot consume ${input.quantity} ${existing.unit} of ${existing.name}; only ${existing.quantity} available.`,
          );
        }

        const nextQuantity = existing.quantity - input.quantity;
        const [updated] = await tx
          .update(pantryItems)
          .set({ quantity: nextQuantity })
          .where(eq(pantryItems.id, existing.id))
          .returning();

        if (!updated) {
          throw new Error('Failed to decrement pantry item quantity');
        }

        await tx.insert(auditLogs).values({
          entity: 'pantry_item',
          entityId: updated.id,
          action: 'PANTRY_CONSUMPTION_RECORDED',
          actorId: input.actorId,
          metadata: {
            groupId: updated.groupId,
            itemName: updated.name,
            consumedQuantity: input.quantity,
            previousQuantity: existing.quantity,
            remainingQuantity: nextQuantity,
            lowStock: isItemLowStock(nextQuantity, updated.reorderPoint),
            ...(input.notes ? { notes: input.notes } : {}),
            recordedAt: input.now.toISOString(),
          },
        });

        return toPantryItemDto(updated);
      });
    },

    async reconcileShelfStableSurplus(input): Promise<PantryItem> {
      if (!input.body.isShelfStable || !input.body.sealedAndPackaged) {
        throw new AppError(
          400,
          'SURPLUS_NOT_ELIGIBLE',
          'Only shelf-stable, sealed and packaged surplus items can be added back to the pantry.',
        );
      }

      return database.transaction(async (tx) => {
        const [group] = await tx
          .select({ id: pantryGroups.id })
          .from(pantryGroups)
          .where(eq(pantryGroups.id, input.groupId))
          .limit(1);

        if (!group) {
          throw new AppError(
            404,
            'PANTRY_GROUP_NOT_FOUND',
            'Pantry group not found',
          );
        }

        const existingRows = await tx
          .select()
          .from(pantryItems)
          .where(eq(pantryItems.groupId, input.groupId))
          .for('update');

        const match = existingRows.find(
          (row) =>
            row.name.trim().toLowerCase() ===
            input.body.name.trim().toLowerCase(),
        );

        let saved: typeof pantryItems.$inferSelect;
        if (match) {
          const [updated] = await tx
            .update(pantryItems)
            .set({ quantity: match.quantity + input.body.quantity })
            .where(eq(pantryItems.id, match.id))
            .returning();
          if (!updated) throw new Error('Failed to update surplus item');
          saved = updated;
        } else {
          const [inserted] = await tx
            .insert(pantryItems)
            .values({
              groupId: input.groupId,
              name: input.body.name,
              quantity: input.body.quantity,
              reorderPoint: input.body.reorderPoint,
              unit: input.body.unit,
            })
            .returning();
          if (!inserted) throw new Error('Failed to insert surplus item');
          saved = inserted;
        }

        await tx.insert(auditLogs).values({
          entity: 'pantry_item',
          entityId: saved.id,
          action: 'PANTRY_SURPLUS_RECONCILED',
          actorId: input.actorId,
          metadata: {
            groupId: input.groupId,
            name: saved.name,
            addedQuantity: input.body.quantity,
            newQuantity: saved.quantity,
            isShelfStable: true,
            sealedAndPackaged: true,
            reconciledAt: input.now.toISOString(),
          },
        });

        return toPantryItemDto(saved);
      });
    },
  };
}
