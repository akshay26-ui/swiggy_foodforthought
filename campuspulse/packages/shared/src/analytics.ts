import { z } from 'zod';
import { EventStatusSchema } from './enums.js';

export const ORGANISER_VS_PLATFORM_NOTE =
  'Budget savings for the organiser are not Swiggy profit. Shown separately.';

export const AnalyticsFunnelStageKeySchema = z.enum([
  'REGISTERED',
  'SELECTED',
  'PAID',
  'LOCKED',
  'COLLECTED',
]);

export const AnalyticsFunnelStageSchema = z.object({
  stage: AnalyticsFunnelStageKeySchema,
  label: z.string(),
  count: z.number().int().min(0),
  percentageOfRegistered: z.number().min(0).max(100),
  tooltip: z.string(),
});

export const OnTimeHandoverStatusSchema = z.enum([
  'ON_TIME',
  'LATE',
  'PENDING',
]);

export const EventAnalyticsKpisSchema = z.object({
  lockedToOrderConversion: z.object({
    percent: z.number().min(0).max(100).nullable(),
    orderedCount: z.number().int().min(0),
    lockedCount: z.number().int().min(0),
    tooltip: z.string(),
  }),
  thresholdAchieved: z.object({
    achieved: z.boolean(),
    lockedCount: z.number().int().min(0),
    minThreshold: z.number().int().min(1),
    tooltip: z.string(),
  }),
  finalTierPrice: z.object({
    pricePerMeal: z.number().int().min(0).nullable(),
    tierName: z.string(),
    isFinal: z.boolean(),
    budgetPerPerson: z.number().int().min(0),
    tooltip: z.string(),
  }),
  onTimeHandover: z.object({
    status: OnTimeHandoverStatusSchema,
    isOnTime: z.boolean().nullable(),
    scheduledDeliveryAt: z.string().nullable(),
    receivedAt: z.string().nullable(),
    deltaMinutes: z.number().int().nullable(),
    tooltip: z.string(),
  }),
  qrHandoverAccuracy: z.object({
    percent: z.number().min(0).max(100).nullable(),
    completedScans: z.number().int().min(0),
    duplicateAttempts: z.number().int().min(0),
    tooltip: z.string(),
  }),
  surplusRecoveryRate: z.object({
    percent: z.number().min(0).max(100).nullable(),
    claimedUnits: z.number().int().min(0),
    eligibleUnits: z.number().int().min(0),
    ineligibleUnits: z.number().int().min(0),
    pendingUnits: z.number().int().min(0),
    disposedUnits: z.number().int().min(0),
    totalSurplusUnits: z.number().int().min(0),
    tooltip: z.string(),
  }),
  contributionEstimate: z.object({
    amount: z.number().int(),
    ratePercent: z.number().min(0).max(100),
    grossOrderValue: z.number().int().min(0),
    tooltip: z.string(),
  }),
});

export const FinancialSeparationSchema = z.object({
  organiserBudgetSavings: z.number().int(),
  perMealBudgetSaving: z.number().int().nullable(),
  sponsorContribution: z.number().int().min(0),
  grossOrderValue: z.number().int().min(0),
  collectedPaymentsTotal: z.number().int().min(0),
  platformContributionEstimate: z.number().int(),
  platformContributionRatePercent: z.number().min(0).max(100),
  mealCountUsed: z.number().int().min(0),
  note: z.string(),
});

export const EventAnalyticsResponseSchema = z.object({
  simulated: z.literal(true),
  eventId: z.string().uuid(),
  eventName: z.string(),
  eventStatus: EventStatusSchema,
  deliveryTime: z.string(),
  targetParticipants: z.number().int().min(1),
  minThreshold: z.number().int().min(1),
  generatedAt: z.string().datetime(),
  kpis: EventAnalyticsKpisSchema,
  funnel: z.array(AnalyticsFunnelStageSchema).length(5),
  financials: FinancialSeparationSchema,
});
