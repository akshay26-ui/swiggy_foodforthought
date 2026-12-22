import type {
  CreatePantryItemRequest,
  InstamartCheckoutRequest,
  InstamartCheckoutResponse,
  PantryConsumptionResponse,
  PantryGroupResponse,
  PantryGroupsListResponse,
  PantryItem,
  PantryItemActionResponse,
  PantryLowStockEvent,
  PantrySuggestionResponse,
  ReconcileShelfStableSurplusRequest,
  RecordPantryConsumptionRequest,
  UpdatePantryItemRequest,
} from '@campuspulse/shared';
import type { InstamartAdapter } from '../../integrations/instamart/index.js';
import { AppError } from '../../utils/errors.js';
import type { PantryRepository } from './pantry.repository.js';

export interface PantryService {
  listGroups(): Promise<PantryGroupsListResponse>;
  getGroup(groupId: string): Promise<PantryGroupResponse>;
  getSuggestedBasket(groupId: string): Promise<PantrySuggestionResponse>;
  checkoutWithInstamart(
    groupId: string,
    body: InstamartCheckoutRequest,
  ): Promise<InstamartCheckoutResponse>;
  reconcileShelfStableSurplus(
    input: {
      groupId: string;
      body: ReconcileShelfStableSurplusRequest;
      actorId: string;
    },
    options?: { now?: Date },
  ): Promise<PantryItemActionResponse>;
  createItem(
    input: { groupId: string; body: CreatePantryItemRequest; actorId: string },
    options?: { now?: Date },
  ): Promise<PantryItemActionResponse>;
  updateItem(
    input: {
      groupId: string;
      itemId: string;
      body: UpdatePantryItemRequest;
      actorId: string;
    },
    options?: { now?: Date },
  ): Promise<PantryItemActionResponse>;
  deleteItem(input: {
    groupId: string;
    itemId: string;
    actorId: string;
  }): Promise<void>;
  recordConsumption(
    input: {
      groupId: string;
      body: RecordPantryConsumptionRequest;
      actorId: string;
    },
    options?: { now?: Date },
  ): Promise<PantryConsumptionResponse>;
}

export function createPantryService(deps: {
  repository: PantryRepository;
  instamartAdapter?: InstamartAdapter;
  onLowStock?: (event: PantryLowStockEvent) => void;
}): PantryService {
  function emitIfLowStock(item: PantryItem, now: Date): boolean {
    if (!item.lowStock) return false;
    deps.onLowStock?.({
      groupId: item.groupId,
      itemId: item.id,
      name: item.name,
      quantity: item.quantity,
      reorderPoint: item.reorderPoint,
      unit: item.unit,
      occurredAt: now.toISOString(),
    });
    return true;
  }

  return {
    async listGroups(): Promise<PantryGroupsListResponse> {
      const groups = await deps.repository.listGroups();
      return { groups };
    },

    async getGroup(groupId: string): Promise<PantryGroupResponse> {
      const group = await deps.repository.getGroupWithItems(groupId);
      if (!group) {
        throw new AppError(
          404,
          'PANTRY_GROUP_NOT_FOUND',
          'Pantry group not found',
        );
      }
      return group;
    },

    async getSuggestedBasket(
      groupId: string,
    ): Promise<PantrySuggestionResponse> {
      const group = await deps.repository.getGroupWithItems(groupId);
      if (!group) {
        throw new AppError(
          404,
          'PANTRY_GROUP_NOT_FOUND',
          'Pantry group not found',
        );
      }

      const items = group.items
        .filter((item) => item.lowStock)
        .map((item) => ({
          itemId: item.id,
          name: item.name,
          quantity: Math.max(item.reorderPoint * 2 - item.quantity, 1),
          unit: item.unit,
        }));

      return {
        simulated: true,
        label: 'AI suggestion (simulated)',
        groupId: group.id,
        items,
      };
    },

    async checkoutWithInstamart(
      groupId: string,
      body: InstamartCheckoutRequest,
    ): Promise<InstamartCheckoutResponse> {
      const group = await deps.repository.getGroupWithItems(groupId);
      if (!group) {
        throw new AppError(
          404,
          'PANTRY_GROUP_NOT_FOUND',
          'Pantry group not found',
        );
      }
      if (!deps.instamartAdapter) {
        throw new AppError(
          503,
          'INSTAMART_ADAPTER_MISSING',
          'Simulated Instamart adapter is not configured',
        );
      }
      return deps.instamartAdapter.checkoutBasket(body.items);
    },

    async reconcileShelfStableSurplus(
      input,
      options,
    ): Promise<PantryItemActionResponse> {
      const now = options?.now ?? new Date();
      const item = await deps.repository.reconcileShelfStableSurplus({
        groupId: input.groupId,
        body: input.body,
        actorId: input.actorId,
        now,
      });
      const lowStockTriggered = emitIfLowStock(item, now);
      return { item, lowStockTriggered };
    },

    async createItem(input, options): Promise<PantryItemActionResponse> {
      const now = options?.now ?? new Date();
      const item = await deps.repository.createItem(input);
      const lowStockTriggered = emitIfLowStock(item, now);
      return { item, lowStockTriggered };
    },

    async updateItem(input, options): Promise<PantryItemActionResponse> {
      const now = options?.now ?? new Date();
      const item = await deps.repository.updateItem(input);
      const lowStockTriggered = emitIfLowStock(item, now);
      return { item, lowStockTriggered };
    },

    deleteItem(input): Promise<void> {
      return deps.repository.deleteItem(input);
    },

    async recordConsumption(
      input,
      options,
    ): Promise<PantryConsumptionResponse> {
      const now = options?.now ?? new Date();
      const item = await deps.repository.recordConsumption({
        groupId: input.groupId,
        itemId: input.body.itemId,
        quantity: input.body.quantity,
        notes: input.body.notes,
        actorId: input.actorId,
        now,
      });
      const lowStockTriggered = emitIfLowStock(item, now);
      return {
        item,
        consumedQuantity: input.body.quantity,
        lowStockTriggered,
      };
    },
  };
}
