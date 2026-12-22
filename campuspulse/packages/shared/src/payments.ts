import { z } from 'zod';
import { IsoDateTimeSchema, UuidSchema } from './common.js';
import { ParticipantStatusSchema, PaymentStatusSchema } from './enums.js';

export const DemoPaymentScenarioSchema = z.enum(['SUCCESS', 'FAIL', 'TIMEOUT']);

export const InitiatePaymentRequestSchema = z.object({
  participantId: UuidSchema,
  amount: z.number().int().nonnegative(),
});

export const PaymentCallbackRequestSchema = z.object({
  paymentId: UuidSchema,
  outcome: z.enum(['SUCCESS', 'FAILED']),
});

export const SimulatePaymentRequestSchema = z.object({
  participantId: UuidSchema,
  amount: z.number().int().nonnegative(),
  idempotencyKey: z.string().trim().min(8).max(128),
  outcome: z.enum(['SUCCESS', 'FAILED']).default('SUCCESS'),
});

export const PaymentSchema = z.object({
  id: UuidSchema,
  participantId: UuidSchema,
  amount: z.number().int().nonnegative(),
  status: PaymentStatusSchema,
  idempotencyKey: z.string().min(1),
  providerRef: z.string().nullable(),
  isSimulated: z.literal(true),
  createdAt: IsoDateTimeSchema,
});

export const PaymentResponseSchema = z.object({
  simulated: z.literal(true),
  provider: z.literal('SIMULATED_PAYMENT'),
  payment: PaymentSchema,
  scenario: DemoPaymentScenarioSchema.optional(),
  idempotentReplay: z.boolean().optional(),
  duplicateCallbackIgnored: z.boolean().optional(),
  participantStatus: ParticipantStatusSchema.optional(),
});

export const SimulatePaymentResponseSchema = z.object({
  simulated: z.literal(true),
  payment: PaymentSchema,
  participantStatus: ParticipantStatusSchema,
  lockedCount: z.number().int().nonnegative(),
  currentTierPrice: z.number().int().nonnegative(),
});
