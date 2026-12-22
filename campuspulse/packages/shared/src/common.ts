import { z } from 'zod';
import { SimulatedIntegrationSchema } from './enums.js';

export const UuidSchema = z.string().uuid();
export const IsoDateTimeSchema = z.string().datetime();
export const DeliveryTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected 24-hour HH:mm format');

export const IdParamSchema = z.object({
  id: UuidSchema,
});

export const SimulationMetaSchema = z.object({
  simulated: z.literal(true),
  integration: SimulatedIntegrationSchema,
  label: z.string().min(1),
});

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.string().min(1),
  timestamp: IsoDateTimeSchema,
});

export const DbHealthResponseSchema = z.object({
  status: z.enum(['ok', 'error']),
  service: z.string().min(1),
  database: z.enum(['connected', 'disconnected']),
  timestamp: IsoDateTimeSchema,
  error: z.string().min(1).optional(),
});

export const ApiErrorBodySchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  details: z.unknown().optional(),
});

export const ApiErrorSchema = z.object({
  error: ApiErrorBodySchema,
});

export const VegNonVegSplitSchema = z.object({
  veg: z.number().int().nonnegative(),
  nonVeg: z.number().int().nonnegative(),
});

export const TierPriceSchema = z.object({
  minParticipants: z.number().int().positive(),
  pricePerMeal: z.number().int().nonnegative(),
});

export const RescueChecklistSchema = z.object({
  served: z.boolean(),
  opened: z.boolean(),
  withinTimeTempWindow: z.boolean(),
  sealedAndLabelled: z.boolean(),
  withinShelfLife: z.boolean(),
  reason: z.string().trim().max(500).optional(),
  organiserConfirmedBy: UuidSchema.optional(),
  captainConfirmedBy: UuidSchema.optional(),
  evaluatedAt: IsoDateTimeSchema.optional(),
  notes: z.string().trim().max(500).optional(),
});
