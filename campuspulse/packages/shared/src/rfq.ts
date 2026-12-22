import { z } from 'zod';
import {
  DeliveryTimeSchema,
  IsoDateTimeSchema,
  UuidSchema,
  VegNonVegSplitSchema,
} from './common.js';
import { EventStatusSchema, MealSlotSchema } from './enums.js';
import { RestaurantQuoteSchema } from './quotes.js';

export const RfqPayloadSchema = z.object({
  eventName: z.string().min(1),
  targetParticipants: z.number().int().positive(),
  budgetCeiling: z.number().int().positive(),
  mealSlot: MealSlotSchema,
  deliveryTime: DeliveryTimeSchema,
  menuChoices: z.literal(3),
  vegSplit: VegNonVegSplitSchema.nullable(),
  packaging: z.literal('sealed individual'),
  receivingPoint: z.string().min(1),
  quoteValidityHours: z.number().int().positive(),
});

export const RfqRecordSchema = z.object({
  id: UuidSchema,
  eventId: UuidSchema,
  payload: RfqPayloadSchema,
  isSimulated: z.literal(true),
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
});

export const RfqResponseSchema = z.object({
  simulated: z.literal(true),
  eventId: UuidSchema,
  rfq: RfqRecordSchema,
});

export const NegotiateEventResponseSchema = z.object({
  simulated: z.literal(true),
  eventId: UuidSchema,
  eventStatus: EventStatusSchema,
  rfq: RfqRecordSchema,
  quotes: z.array(RestaurantQuoteSchema),
});
