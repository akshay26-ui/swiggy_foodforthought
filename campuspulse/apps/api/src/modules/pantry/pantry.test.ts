import { randomUUID } from 'node:crypto';
import {
  ApiErrorSchema,
  InstamartCheckoutResponseSchema,
  PantryConsumptionResponseSchema,
  PantryGroupResponseSchema,
  PantryGroupsListResponseSchema,
  PantryItemActionResponseSchema,
  PantrySuggestionResponseSchema,
  SIMULATED_INSTAMART_BANNER,
  type PantryItem,
  type PantryLowStockEvent,
} from '@campuspulse/shared';
import type { Express } from 'express';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { SimulatedInstamartAdapter } from '../../integrations/instamart/index.js';
import { AppError } from '../../utils/errors.js';
import { signAccessToken } from '../auth/jwt.js';
import { isItemLowStock, type PantryRepository } from './pantry.repository.js';
import { createPantryRouter } from './pantry.router.js';
import { createPantryService } from './pantry.service.js';

const JWT_SECRET = 'campuspulse-pantry-test-secret-12345';
const GROUP_ID = '11111111-1111-4111-8111-111111111111';
const OWNER_ID = '22222222-2222-4222-8222-222222222222';
const MANAGER_ID = '33333333-3333-4333-8333-333333333333';
const STUDENT_ID = '44444444-4444-4444-8444-444444444444';

function createInMemoryPantryRepo() {
  const items = new Map<string, PantryItem>();

  const repository: PantryRepository = {
    async listGroups() {
      return [{ id: GROUP_ID, name: 'Hostel Pantry', ownerId: OWNER_ID }];
    },
    async getGroupWithItems(groupId) {
      if (groupId !== GROUP_ID) return null;
      return {
        id: GROUP_ID,
        name: 'Hostel Pantry',
        ownerId: OWNER_ID,
        items: [...items.values()],
      };
    },
    async createItem({ groupId, body }) {
      if (groupId !== GROUP_ID) {
        throw new AppError(404, 'PANTRY_GROUP_NOT_FOUND', 'Not found');
      }
      const item: PantryItem = {
        id: randomUUID(),
        groupId,
        name: body.name,
        quantity: body.quantity,
        reorderPoint: body.reorderPoint,
        unit: body.unit,
        lowStock: isItemLowStock(body.quantity, body.reorderPoint),
      };
      items.set(item.id, item);
      return item;
    },
    async updateItem({ groupId, itemId, body }) {
      const existing = items.get(itemId);
      if (!existing || existing.groupId !== groupId) {
        throw new AppError(404, 'PANTRY_ITEM_NOT_FOUND', 'Not found');
      }
      const quantity = body.quantity ?? existing.quantity;
      const reorderPoint = body.reorderPoint ?? existing.reorderPoint;
      const updated: PantryItem = {
        ...existing,
        name: body.name ?? existing.name,
        quantity,
        reorderPoint,
        unit: body.unit ?? existing.unit,
        lowStock: isItemLowStock(quantity, reorderPoint),
      };
      items.set(itemId, updated);
      return updated;
    },
    async deleteItem({ groupId, itemId }) {
      const existing = items.get(itemId);
      if (!existing || existing.groupId !== groupId) {
        throw new AppError(404, 'PANTRY_ITEM_NOT_FOUND', 'Not found');
      }
      items.delete(itemId);
    },
    async recordConsumption({ groupId, itemId, quantity }) {
      const existing = items.get(itemId);
      if (!existing || existing.groupId !== groupId) {
        throw new AppError(404, 'PANTRY_ITEM_NOT_FOUND', 'Not found');
      }
      if (existing.quantity < quantity) {
        throw new AppError(409, 'INSUFFICIENT_STOCK', 'Insufficient stock');
      }
      const nextQuantity = existing.quantity - quantity;
      const updated: PantryItem = {
        ...existing,
        quantity: nextQuantity,
        lowStock: isItemLowStock(nextQuantity, existing.reorderPoint),
      };
      items.set(itemId, updated);
      return updated;
    },
    async reconcileShelfStableSurplus({ groupId, body }) {
      if (!body.isShelfStable || !body.sealedAndPackaged) {
        throw new AppError(
          400,
          'SURPLUS_NOT_ELIGIBLE',
          'Only shelf-stable, sealed and packaged surplus items can be added back to the pantry.',
        );
      }
      const match = [...items.values()].find(
        (i) =>
          i.groupId === groupId &&
          i.name.toLowerCase() === body.name.toLowerCase(),
      );
      if (match) {
        const nextQty = match.quantity + body.quantity;
        const updated: PantryItem = {
          ...match,
          quantity: nextQty,
          lowStock: isItemLowStock(nextQty, match.reorderPoint),
        };
        items.set(match.id, updated);
        return updated;
      }
      const inserted: PantryItem = {
        id: randomUUID(),
        groupId,
        name: body.name,
        quantity: body.quantity,
        reorderPoint: body.reorderPoint,
        unit: body.unit,
        lowStock: isItemLowStock(body.quantity, body.reorderPoint),
      };
      items.set(inserted.id, inserted);
      return inserted;
    },
  };

  return { repository, items };
}

async function withServer(
  app: Express,
  fn: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = app.listen(0);
  try {
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Expected TCP address');
    }
    await fn(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

describe('Pantry module', () => {
  it('supports groups, lowStock, consumption + socket alert, suggestions, Instamart sim checkout, and shelf-stable surplus reconciliation', async () => {
    const store = createInMemoryPantryRepo();
    const lowStockEvents: PantryLowStockEvent[] = [];
    const service = createPantryService({
      repository: store.repository,
      instamartAdapter: new SimulatedInstamartAdapter(),
      onLowStock: (evt) => {
        lowStockEvents.push(evt);
      },
    });
    const app = createApp({
      corsOrigin: 'http://localhost:5173',
      checkDb: async () => undefined,
      pantryRouter: createPantryRouter({
        pantryService: service,
        jwtSecret: JWT_SECRET,
      }),
    });

    const managerToken = signAccessToken(
      { id: MANAGER_ID, email: 'pantry@demo.edu', role: 'PANTRY_MANAGER' },
      JWT_SECRET,
    );
    const studentToken = signAccessToken(
      { id: STUDENT_ID, email: 'stu@demo.edu', role: 'STUDENT' },
      JWT_SECRET,
    );

    await withServer(app, async (baseUrl) => {
      // Groups list
      const groups = PantryGroupsListResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/pantry/groups`, {
            headers: { authorization: `Bearer ${managerToken}` },
          })
        ).json(),
      );
      expect(groups.groups[0]?.name).toBe('Hostel Pantry');

      // Student forbidden from mutating items
      const forbidden = await fetch(`${baseUrl}/pantry/${GROUP_ID}/items`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify({
          name: 'Maggi',
          quantity: 10,
          reorderPoint: 3,
          unit: 'packets',
        }),
      });
      expect(forbidden.status).toBe(403);

      // PANTRY_MANAGER creates item above reorderPoint
      const createRes = await fetch(`${baseUrl}/pantry/${GROUP_ID}/items`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${managerToken}`,
        },
        body: JSON.stringify({
          name: 'Maggi',
          quantity: 6,
          reorderPoint: 3,
          unit: 'packets',
        }),
      });
      expect(createRes.status).toBe(201);
      const created = PantryItemActionResponseSchema.parse(
        await createRes.json(),
      );
      expect(created.item.lowStock).toBe(false);
      expect(lowStockEvents).toHaveLength(0);

      // Consumption reduces quantity to reorderPoint (3 <= 3) -> emits pantry:low-stock
      const consumeRes = await fetch(
        `${baseUrl}/pantry/${GROUP_ID}/consumption`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${managerToken}`,
          },
          body: JSON.stringify({ itemId: created.item.id, quantity: 3 }),
        },
      );
      expect(consumeRes.status).toBe(200);
      const consumed = PantryConsumptionResponseSchema.parse(
        await consumeRes.json(),
      );
      expect(consumed.item.quantity).toBe(3);
      expect(consumed.item.lowStock).toBe(true);
      expect(lowStockEvents).toHaveLength(1);

      // Suggested replenishment basket (AI suggestion simulated)
      const sug = PantrySuggestionResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/pantry/${GROUP_ID}/suggestions`, {
            headers: { authorization: `Bearer ${managerToken}` },
          })
        ).json(),
      );
      expect(sug.simulated).toBe(true);
      expect(sug.label).toBe('AI suggestion (simulated)');
      expect(sug.items).toEqual([
        {
          itemId: created.item.id,
          name: 'Maggi',
          quantity: 3,
          unit: 'packets',
        },
      ]);

      // Simulated Instamart checkout
      const checkoutRes = await fetch(
        `${baseUrl}/pantry/${GROUP_ID}/instamart-checkout`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${managerToken}`,
          },
          body: JSON.stringify({ items: sug.items }),
        },
      );
      expect(checkoutRes.status).toBe(200);
      const checkout = InstamartCheckoutResponseSchema.parse(
        await checkoutRes.json(),
      );
      expect(checkout.simulated).toBe(true);
      expect(checkout.banner).toBe(SIMULATED_INSTAMART_BANNER);
      expect(checkout.cartId).toMatch(/^SIM-INSTA-[A-F0-9]{8}$/);

      // Reject non-shelf-stable / unsealed surplus reconciliation
      const badSurplus = await fetch(
        `${baseUrl}/pantry/${GROUP_ID}/reconcile-surplus`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${managerToken}`,
          },
          body: JSON.stringify({
            name: 'Biscuits',
            quantity: 5,
            unit: 'packets',
            isShelfStable: true,
            sealedAndPackaged: false,
          }),
        },
      );
      expect(badSurplus.status).toBe(400);
      expect(ApiErrorSchema.parse(await badSurplus.json()).error.code).toBe(
        'SURPLUS_NOT_ELIGIBLE',
      );

      // Accept sealed shelf-stable surplus
      const okSurplus = await fetch(
        `${baseUrl}/pantry/${GROUP_ID}/reconcile-surplus`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${managerToken}`,
          },
          body: JSON.stringify({
            name: 'Maggi',
            quantity: 4,
            unit: 'packets',
            isShelfStable: true,
            sealedAndPackaged: true,
          }),
        },
      );
      expect(okSurplus.status).toBe(200);
      expect(
        PantryItemActionResponseSchema.parse(await okSurplus.json()).item
          .quantity,
      ).toBe(7);

      // Over-consumption rejected with 409 INSUFFICIENT_STOCK
      const overRes = await fetch(`${baseUrl}/pantry/${GROUP_ID}/consumption`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${managerToken}`,
        },
        body: JSON.stringify({ itemId: created.item.id, quantity: 99 }),
      });
      expect(overRes.status).toBe(409);

      // GET /pantry/:groupId
      const group = PantryGroupResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/pantry/${GROUP_ID}`, {
            headers: { authorization: `Bearer ${studentToken}` },
          })
        ).json(),
      );
      expect(group.items[0]?.quantity).toBe(7);
      expect(group.items[0]?.lowStock).toBe(false);

      // DELETE removes item
      const delRes = await fetch(
        `${baseUrl}/pantry/${GROUP_ID}/items/${created.item.id}`,
        {
          method: 'DELETE',
          headers: { authorization: `Bearer ${managerToken}` },
        },
      );
      expect(delRes.status).toBe(204);
      expect(store.items.size).toBe(0);
    });
  });
});
