import { z } from 'zod';
import {
  DeliveryTimeSchema,
  IsoDateTimeSchema,
  TierPriceSchema,
  UuidSchema,
  VegNonVegSplitSchema,
} from './common.js';
import {
  BatchStatusSchema,
  EventStatusSchema,
  MealSlotSchema,
} from './enums.js';

export const ShareTokenParamSchema = z.object({
  shareToken: z.string().trim().min(8).max(128),
});

export const EventConfigSchema = z.object({
  budgetPerPerson: z.number().int().positive(),
  expectedParticipants: z.number().int().positive().nullable().optional(),
  targetParticipants: z.number().int().positive(),
  minThreshold: z.number().int().positive(),
  selectionDeadline: IsoDateTimeSchema,
  autoOrderEnabled: z.boolean(),
  vegNonvegSplit: VegNonVegSplitSchema.nullable(),
  deliveryTime: DeliveryTimeSchema,
  sponsorContribution: z.number().int().nonnegative(),
});

export const MealSlotItemSchema = z.object({
  id: UuidSchema,
  eventId: UuidSchema,
  slot: MealSlotSchema,
  deliveryTime: DeliveryTimeSchema,
});

export const CreateEventRequestSchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    venue: z.string().trim().min(2).max(200),
    eventDate: IsoDateTimeSchema,
    budgetPerPerson: z.number().int().positive('Budget must be greater than 0'),
    expectedParticipants: z.number().int().positive().nullable().optional(),
    targetParticipants: z.number().int().positive(),
    minThreshold: z.number().int().positive(),
    selectionDeadline: IsoDateTimeSchema,
    autoOrderEnabled: z.boolean().default(false),
    vegNonvegSplit: VegNonVegSplitSchema.nullable().optional(),
    deliveryTime: DeliveryTimeSchema,
    sponsorContribution: z.number().int().nonnegative().default(0),
    mealSlot: MealSlotSchema,
  })
  .refine((data) => data.targetParticipants >= data.minThreshold, {
    message: 'targetParticipants must be greater than or equal to minThreshold',
    path: ['targetParticipants'],
  });

export const EventSummarySchema = z.object({
  id: UuidSchema,
  organiserId: UuidSchema,
  name: z.string().min(1),
  venue: z.string().min(1),
  eventDate: IsoDateTimeSchema,
  status: EventStatusSchema,
  shareToken: z.string().nullable(),
  lockedCount: z.number().int().nonnegative(),
  targetParticipants: z.number().int().positive(),
  minThreshold: z.number().int().positive(),
  createdAt: IsoDateTimeSchema,
});

export const EventDetailResponseSchema = EventSummarySchema.extend({
  config: EventConfigSchema,
  mealSlots: z.array(MealSlotItemSchema),
});

export const EventListResponseSchema = z.object({
  events: z.array(EventSummarySchema),
});

export const PublishEventResponseSchema = z.object({
  event: EventSummarySchema,
  shareToken: z.string().min(1),
});

export const PublicEventResponseSchema = z.object({
  id: UuidSchema,
  name: z.string().min(1),
  venue: z.string().min(1),
  eventDate: IsoDateTimeSchema,
  status: EventStatusSchema,
  shareToken: z.string().min(1),
  config: EventConfigSchema,
  mealSlots: z.array(MealSlotItemSchema),
});

export const PublicEventSummarySchema = z.object({
  id: UuidSchema,
  name: z.string().min(1),
  venue: z.string().min(1),
  eventDate: IsoDateTimeSchema,
  status: EventStatusSchema,
  shareToken: z.string().min(1),
  lockedCount: z.number().int().nonnegative(),
  targetParticipants: z.number().int().positive(),
  minThreshold: z.number().int().positive(),
  tier: z.string().min(1),
  pricePerMeal: z.number().int().nonnegative(),
  nextTierAt: z.number().int().positive().nullable(),
  nextTierPrice: z.number().int().nonnegative().nullable(),
});

export const PublicEventsListResponseSchema = z.object({
  events: z.array(PublicEventSummarySchema),
});

export const MenuMealItemSchema = z.object({
  mealId: UuidSchema,
  restaurantId: UuidSchema,
  name: z.string().min(1),
  description: z.string().nullable(),
  price: z.number().int().nonnegative(),
  isVeg: z.boolean(),
  portion: z.string().nullable(),
  approved: z.boolean(),
});

export const EventMenuResponseSchema = z.object({
  eventId: UuidSchema,
  items: z.array(MenuMealItemSchema),
});

export const EventProgressResponseSchema = z.object({
  eventId: UuidSchema,
  status: EventStatusSchema,
  lockedCount: z.number().int().nonnegative(),
  targetParticipants: z.number().int().positive(),
  minThreshold: z.number().int().positive(),
  completionPercent: z.number().min(0).max(100),
  currentTierPrice: z.number().int().nonnegative(),
  nextTier: TierPriceSchema.nullable(),
  participantsToNextTier: z.number().int().nonnegative().nullable(),
});

export const EventBatchSummarySchema = z.object({
  id: UuidSchema,
  eventId: UuidSchema,
  batchKey: z.string().min(1),
  lockedCount: z.number().int().nonnegative(),
  finalTierPrice: z.number().int().nonnegative(),
  status: BatchStatusSchema,
  placedAt: IsoDateTimeSchema.nullable(),
});

export const TriggerBatchOrderResponseSchema = z.object({
  simulated: z.literal(true),
  batch: EventBatchSummarySchema,
  externalOrderRef: z.string().min(1),
  eventStatus: EventStatusSchema,
});

export const AutoOrderCheckCodeSchema = z.enum([
  'EVENT_IN_LOCKING',
  'QUOTE_NOT_EXPIRED',
  'MENU_APPROVED',
  'ORGANISER_AUTHORISED',
  'BUDGET_NOT_EXCEEDED',
]);

export const ValidationCheckResultSchema = z.object({
  check: AutoOrderCheckCodeSchema,
  passed: z.boolean(),
  message: z.string().min(1),
});

export const AutoOrderTriggerResponseSchema = z.object({
  simulated: z.literal(true),
  triggered: z.boolean(),
  duplicate: z.boolean(),
  batch: EventBatchSummarySchema.nullable(),
  externalOrderRef: z.string().min(1).nullable(),
  eventStatus: EventStatusSchema,
  validationReport: z.array(ValidationCheckResultSchema),
});

export const SimulatedDeliveryStatusSchema = z.enum([
  'PLACED',
  'IN_TRANSIT',
  'DELIVERED_TO_CAMPUS',
]);

export const LiveBatchUpdateSchema = z.object({
  simulated: z.literal(true),
  eventId: UuidSchema,
  batchId: UuidSchema,
  batchKey: z.string().min(1),
  externalRef: z.string().min(1),
  batchStatus: BatchStatusSchema,
  deliveryStatus: SimulatedDeliveryStatusSchema,
  message: z.string().min(1),
  updatedAt: IsoDateTimeSchema,
});

export const DeadlineEventActionSchema = z.enum([
  'BATCH_TRIGGERED',
  'DUPLICATE_BATCH',
  'BATCH_VALIDATION_FAILED',
  'CLOSED_BELOW_THRESHOLD',
  'ALREADY_CLOSED',
]);

export const DeadlineEventOutcomeSchema = z.object({
  eventId: UuidSchema,
  lockedCount: z.number().int().nonnegative(),
  minThreshold: z.number().int().positive(),
  action: DeadlineEventActionSchema,
  refundedCount: z.number().int().nonnegative(),
  refundReason: z.string().nullable(),
  finalTierPrice: z.number().int().nonnegative().nullable(),
  batchKey: z.string().nullable(),
  validationReport: z.array(ValidationCheckResultSchema).optional(),
});

export const DeadlineCheckJobResultSchema = z.object({
  simulated: z.literal(true),
  checkedAt: IsoDateTimeSchema,
  processedCount: z.number().int().nonnegative(),
  outcomes: z.array(DeadlineEventOutcomeSchema),
});

export const LiveProgressUpdateSchema = z.object({
  eventId: UuidSchema,
  locked: z.number().int().nonnegative(),
  target: z.number().int().positive(),
  tier: z.string().min(1),
  pricePerMeal: z.number().int().nonnegative(),
  nextTierAt: z.number().int().positive().nullable(),
  nextTierPrice: z.number().int().nonnegative().nullable(),
});

export const LiveJoinEventRequestSchema = z
  .object({
    eventId: UuidSchema.optional(),
    shareToken: z.string().trim().min(8).max(128).optional(),
  })
  .refine((data) => Boolean(data.eventId || data.shareToken), {
    message: 'Either eventId or shareToken is required',
  });

export const LiveJoinEventAckSchema = z.union([
  z.object({
    ok: z.literal(true),
    eventId: UuidSchema,
    room: z.string().min(1),
  }),
  z.object({
    ok: z.literal(false),
    code: z.enum([
      'VALIDATION_ERROR',
      'UNAUTHORIZED',
      'FORBIDDEN',
      'EVENT_NOT_FOUND',
    ]),
    message: z.string().min(1),
  }),
]);
