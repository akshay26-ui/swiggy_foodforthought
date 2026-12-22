import { z } from 'zod';
import { IsoDateTimeSchema, UuidSchema } from './common.js';
import {
  BatchStatusSchema,
  EventStatusSchema,
  ParticipantStatusSchema,
  PickupPassStatusSchema,
} from './enums.js';

export const ManifestMealItemSchema = z.object({
  mealId: UuidSchema,
  mealName: z.string().min(1),
  isVeg: z.boolean(),
  orderedCount: z.number().int().nonnegative(),
  collectedCount: z.number().int().nonnegative(),
});

export const CaptainManifestResponseSchema = z.object({
  eventId: UuidSchema,
  batchStatus: BatchStatusSchema.nullable(),
  totalLocked: z.number().int().nonnegative(),
  totalCollected: z.number().int().nonnegative(),
  totalRemaining: z.number().int().nonnegative(),
  items: z.array(ManifestMealItemSchema),
});

export const ScanPickupRequestSchema = z.object({
  eventId: UuidSchema,
  token: z.string().trim().min(16).max(512),
});

export const PickupPassSchema = z.object({
  id: UuidSchema,
  participantId: UuidSchema,
  eventId: UuidSchema,
  status: PickupPassStatusSchema,
  createdAt: IsoDateTimeSchema,
});

export const PickupRecordSchema = z.object({
  id: UuidSchema,
  passId: UuidSchema,
  captainId: UuidSchema,
  scannedAt: IsoDateTimeSchema,
});

export const ScanPickupResponseSchema = z.object({
  simulated: z.literal(true),
  status: z.literal('COLLECTED'),
  pass: PickupPassSchema,
  record: PickupRecordSchema,
  participantStatus: ParticipantStatusSchema,
  mealName: z.string().min(1).nullable(),
});

export const MyPassQuerySchema = z.object({
  eventId: UuidSchema.optional(),
});

export const RegeneratePassRequestSchema = z.object({
  eventId: UuidSchema,
});

export const MyPassResponseSchema = z.object({
  pass: PickupPassSchema,
  qrPayload: z.string().min(16),
  qrDataUrl: z.string().startsWith('data:image/png;base64,'),
  eventName: z.string().min(1).nullable(),
  mealName: z.string().min(1).nullable(),
});

export const CaptainAssignedEventSchema = z.object({
  eventId: UuidSchema,
  name: z.string().min(1),
  venue: z.string().min(1),
  eventDate: IsoDateTimeSchema,
  deliveryTime: z.string().min(1),
  eventStatus: EventStatusSchema,
  batchId: UuidSchema.nullable(),
  batchKey: z.string().min(1).nullable(),
  batchStatus: BatchStatusSchema.nullable(),
  lockedCount: z.number().int().nonnegative(),
  finalTierPrice: z.number().int().nonnegative().nullable(),
  totalCollected: z.number().int().nonnegative(),
});

export const CaptainEventsListResponseSchema = z.object({
  events: z.array(CaptainAssignedEventSchema),
});

export const SealedPackItemSchema = z.object({
  id: z.string().min(1),
  mealId: UuidSchema,
  mealName: z.string().min(1),
  isVeg: z.boolean(),
  quantity: z.number().int().nonnegative(),
});

export const CaptainEventDetailResponseSchema = z.object({
  event: CaptainAssignedEventSchema,
  manifest: CaptainManifestResponseSchema,
  sealedPacks: z.array(SealedPackItemSchema),
  receivedByCaptainId: UuidSchema.nullable(),
  receivedAt: IsoDateTimeSchema.nullable(),
  shortfallCount: z.number().int().nonnegative(),
  shortfallNotes: z.string().nullable(),
});

export const MarkBatchReceivedRequestSchema = z
  .object({
    confirmedPackIds: z.array(z.string().min(1)),
    allPacksConfirmed: z.boolean(),
    shortfallCount: z.number().int().nonnegative().default(0),
    shortfallNotes: z.string().trim().max(500).optional(),
  })
  .refine(
    (data) =>
      data.allPacksConfirmed ||
      (data.shortfallCount > 0 &&
        Boolean(data.shortfallNotes && data.shortfallNotes.trim().length > 0)),
    {
      message:
        'Confirm all sealed packs or record a shortfall count and notes.',
      path: ['shortfallNotes'],
    },
  );

export const MarkBatchReceivedResponseSchema = z.object({
  simulated: z.literal(true),
  eventId: UuidSchema,
  batchId: UuidSchema,
  batchStatus: BatchStatusSchema,
  eventStatus: EventStatusSchema,
  receivedByCaptainId: UuidSchema,
  receivedAt: IsoDateTimeSchema,
  allPacksConfirmed: z.boolean(),
  shortfallCount: z.number().int().nonnegative(),
  shortfallNotes: z.string().nullable(),
});

export const ReconciliationIncidentSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  count: z.number().int().nonnegative(),
});

export const CaptainReconciliationResponseSchema = z.object({
  eventId: UuidSchema,
  batchId: UuidSchema.nullable(),
  batchStatus: BatchStatusSchema.nullable(),
  eventStatus: EventStatusSchema,
  received: z.number().int().nonnegative(),
  locked: z.number().int().nonnegative(),
  collected: z.number().int().nonnegative(),
  unclaimed: z.number().int().nonnegative(),
  balanced: z.boolean(),
  canCloseShift: z.boolean(),
  shortfallCount: z.number().int().nonnegative(),
  shortfallNotes: z.string().nullable(),
  incidents: z.array(ReconciliationIncidentSchema),
  closedAt: IsoDateTimeSchema.nullable(),
  closedByCaptainId: UuidSchema.nullable(),
});

export const CloseShiftResponseSchema = z.object({
  simulated: z.literal(true),
  eventId: UuidSchema,
  batchId: UuidSchema,
  batchStatus: BatchStatusSchema,
  eventStatus: EventStatusSchema,
  received: z.number().int().nonnegative(),
  collected: z.number().int().nonnegative(),
  unclaimed: z.number().int().nonnegative(),
  closedAt: IsoDateTimeSchema,
  closedByCaptainId: UuidSchema,
});
