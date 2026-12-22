import { z } from 'zod';
import { IsoDateTimeSchema, UuidSchema } from './common.js';

export const PantryItemSchema = z.object({
  id: UuidSchema,
  groupId: UuidSchema,
  name: z.string().min(1),
  quantity: z.number().int().nonnegative(),
  reorderPoint: z.number().int().nonnegative(),
  unit: z.string().min(1),
  lowStock: z.boolean(),
});

export const PantryGroupResponseSchema = z.object({
  id: UuidSchema,
  name: z.string().min(1),
  ownerId: UuidSchema,
  items: z.array(PantryItemSchema),
});

export const CreatePantryItemRequestSchema = z.object({
  name: z.string().trim().min(1).max(120),
  quantity: z.number().int().nonnegative(),
  reorderPoint: z.number().int().nonnegative(),
  unit: z.string().trim().min(1).max(40),
});

export const UpdatePantryItemRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    quantity: z.number().int().nonnegative().optional(),
    reorderPoint: z.number().int().nonnegative().optional(),
    unit: z.string().trim().min(1).max(40).optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.quantity !== undefined ||
      data.reorderPoint !== undefined ||
      data.unit !== undefined,
    { message: 'At least one field must be provided to update' },
  );

export const RecordPantryConsumptionRequestSchema = z.object({
  itemId: UuidSchema,
  quantity: z.number().int().positive(),
  notes: z.string().trim().max(300).optional(),
});

export const PantryLowStockEventSchema = z.object({
  groupId: UuidSchema,
  itemId: UuidSchema,
  name: z.string().min(1),
  quantity: z.number().int().nonnegative(),
  reorderPoint: z.number().int().nonnegative(),
  unit: z.string().min(1),
  occurredAt: IsoDateTimeSchema,
});

export const PantryItemActionResponseSchema = z.object({
  item: PantryItemSchema,
  lowStockTriggered: z.boolean(),
});

export const PantryConsumptionResponseSchema = z.object({
  item: PantryItemSchema,
  consumedQuantity: z.number().int().positive(),
  lowStockTriggered: z.boolean(),
});

export const SIMULATED_INSTAMART_BANNER =
  'Simulated Instamart checkout — no order is placed.' as const;

export const PantryGroupSummarySchema = z.object({
  id: UuidSchema,
  name: z.string().min(1),
  ownerId: UuidSchema,
});

export const PantryGroupsListResponseSchema = z.object({
  groups: z.array(PantryGroupSummarySchema),
});

export const PantryBasketItemSchema = z.object({
  itemId: UuidSchema,
  name: z.string().min(1),
  quantity: z.number().int().positive(),
  unit: z.string().min(1),
});

export const PantrySuggestionResponseSchema = z.object({
  simulated: z.literal(true),
  label: z.literal('AI suggestion (simulated)'),
  groupId: UuidSchema,
  items: z.array(PantryBasketItemSchema),
});

export const InstamartCheckoutRequestSchema = z.object({
  items: z.array(PantryBasketItemSchema).min(1),
});

export const InstamartCheckoutResponseSchema = z.object({
  simulated: z.literal(true),
  provider: z.literal('SIMULATED_INSTAMART'),
  banner: z.literal(SIMULATED_INSTAMART_BANNER),
  cartId: z.string().min(1),
  message: z.string().min(1),
  itemCount: z.number().int().positive(),
  checkedOutAt: IsoDateTimeSchema,
});

export const ReconcileShelfStableSurplusRequestSchema = z.object({
  name: z.string().trim().min(1).max(120),
  quantity: z.number().int().positive(),
  unit: z.string().trim().min(1).max(40),
  reorderPoint: z.number().int().nonnegative().default(2),
  isShelfStable: z.boolean(),
  sealedAndPackaged: z.boolean(),
});
