import { z } from 'zod';
import { UuidSchema } from './common.js';
import { ParticipantStatusSchema } from './enums.js';

export const RegisterParticipantRequestSchema = z.object({
  userId: UuidSchema.optional(),
});

export const SelectMealRequestSchema = z.object({
  mealId: UuidSchema,
  eventId: UuidSchema.optional(),
});

export const ParticipantSchema = z.object({
  id: UuidSchema,
  eventId: UuidSchema,
  userId: UuidSchema,
  mealId: UuidSchema.nullable(),
  status: ParticipantStatusSchema,
});

export const RegisterParticipantResponseSchema = z.object({
  participant: ParticipantSchema,
});

export const MealAllowanceBreakdownSchema = z.object({
  mealPrice: z.number().int().nonnegative(),
  allowance: z.number().int().nonnegative(),
  upgradeAmount: z.number().int().nonnegative(),
  isIncluded: z.boolean(),
  amountDue: z.number().int().nonnegative(),
});

export const SelectMealResponseSchema = MealAllowanceBreakdownSchema.extend({
  participant: ParticipantSchema,
});

export const MyParticipantResponseSchema = z.object({
  participant: ParticipantSchema.nullable(),
  breakdown: MealAllowanceBreakdownSchema.nullable(),
});
