import { z } from 'zod';
import {
  IsoDateTimeSchema,
  RescueChecklistSchema,
  UuidSchema,
} from './common.js';
import { RescueEligibilityStatusSchema } from './enums.js';

export const RESCUE_RACK_BANNER_TEXT =
  'Demo only — no food is sold or donated in this MVP.' as const;

export const RescueItemSchema = z.object({
  id: UuidSchema,
  eventId: UuidSchema,
  eventName: z.string().min(1).nullable(),
  mealId: UuidSchema.nullable(),
  mealName: z.string().min(1).nullable(),
  quantity: z.number().int().nonnegative(),
  eligibilityStatus: RescueEligibilityStatusSchema,
  checklist: RescueChecklistSchema.nullable(),
  isSimulated: z.literal(true),
  createdAt: IsoDateTimeSchema,
});

export const RescueItemsListResponseSchema = z.object({
  simulated: z.literal(true),
  banner: z.literal(RESCUE_RACK_BANNER_TEXT),
  items: z.array(RescueItemSchema),
});

export const GenerateRescueItemsResponseSchema = z.object({
  simulated: z.literal(true),
  banner: z.literal(RESCUE_RACK_BANNER_TEXT),
  createdCount: z.number().int().nonnegative(),
  items: z.array(RescueItemSchema),
});

export const EvaluateRescueChecklistRequestSchema = z.object({
  served: z.boolean(),
  opened: z.boolean(),
  withinTimeTempWindow: z.boolean(),
  sealedAndLabelled: z.boolean(),
  withinShelfLife: z.boolean(),
  notes: z.string().trim().max(500).optional(),
});

export const DisposeRescueItemRequestSchema = z.object({
  reason: z.string().trim().min(1).max(500),
});

export const RescueActionResponseSchema = z.object({
  simulated: z.literal(true),
  banner: z.literal(RESCUE_RACK_BANNER_TEXT),
  item: RescueItemSchema,
  failureReasons: z.array(z.string()).optional(),
});
