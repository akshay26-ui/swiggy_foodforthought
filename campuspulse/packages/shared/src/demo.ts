import { z } from 'zod';
import { IsoDateTimeSchema, UuidSchema } from './common.js';
import { EventStatusSchema } from './enums.js';

export const DEMO_FAST_FORWARD_LABEL =
  'Simulated fast-forward payments — no real money charged' as const;

export const DemoResetClearedCountsSchema = z.object({
  participants: z.number().int().nonnegative(),
  payments: z.number().int().nonnegative(),
  pickupPasses: z.number().int().nonnegative(),
  pickupRecords: z.number().int().nonnegative(),
  rescueItems: z.number().int().nonnegative(),
  orders: z.number().int().nonnegative(),
  batches: z.number().int().nonnegative(),
  quotes: z.number().int().nonnegative(),
  rfqs: z.number().int().nonnegative(),
  menuItems: z.number().int().nonnegative(),
  auditLogs: z.number().int().nonnegative(),
});

export const DemoResetResponseSchema = z.object({
  simulated: z.literal(true),
  provider: z.literal('SIMULATED_DEMO'),
  eventId: UuidSchema,
  eventName: z.string().min(1),
  status: EventStatusSchema,
  clearedCounts: DemoResetClearedCountsSchema,
  resetAt: IsoDateTimeSchema,
  message: z.string().min(1),
});

export const DemoFastForwardRequestSchema = z.object({
  eventId: UuidSchema.optional(),
  targetLockedCount: z.number().int().positive().max(500).default(150),
});

export const DemoFastForwardResponseSchema = z.object({
  simulated: z.literal(true),
  provider: z.literal('SIMULATED_PAYMENT'),
  label: z.literal(DEMO_FAST_FORWARD_LABEL),
  eventId: UuidSchema,
  eventStatus: EventStatusSchema,
  previousLockedCount: z.number().int().nonnegative(),
  addedLockedCount: z.number().int().nonnegative(),
  lockedCount: z.number().int().nonnegative(),
  tierName: z.string().min(1),
  pricePerMeal: z.number().int().nonnegative(),
  batchTriggered: z.boolean(),
  batchKey: z.string().nullable(),
  externalOrderRef: z.string().nullable(),
});
