import {
  ORGANISER_VS_PLATFORM_NOTE,
  type EventAnalyticsResponse,
  type EventStatus,
  type OnTimeHandoverStatus,
} from '@campuspulse/shared';
import { DEFAULT_DEMO_TIERS, getTier } from '../pricing/tiers.js';

/**
 * Simulated platform contribution margin rate (illustrative MVP constant).
 * Distinct from organiser budget savings.
 */
export const SIMULATED_PLATFORM_CONTRIBUTION_RATE_PERCENT = 5;

export interface EventAnalyticsSnapshot {
  eventId: string;
  organiserId: string;
  eventName: string;
  eventStatus: EventStatus;
  eventDate: Date;
  deliveryTime: string;
  budgetPerPerson: number;
  sponsorContribution: number;
  targetParticipants: number;
  minThreshold: number;
  batch: {
    lockedCount: number;
    finalTierPrice: number;
    placedAt: Date | null;
  } | null;
  receivedAt: Date | null;
  funnelCounts: {
    registered: number;
    selected: number;
    paid: number;
    locked: number;
    collected: number;
  };
  collectedPaymentsTotal: number;
  qr: {
    completedScans: number;
    duplicateAttempts: number;
  };
  surplus: {
    eligibleUnits: number;
    claimedUnits: number;
    ineligibleUnits: number;
    pendingUnits: number;
    disposedUnits: number;
  };
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function percent(numerator: number, denominator: number): number | null {
  if (denominator <= 0) return null;
  return round1((numerator / denominator) * 100);
}

/**
 * Parses a delivery time string ("20:45" or "8:45 PM") onto the calendar date
 * of `eventDate` in UTC so server calculations are deterministic across hosts.
 */
export function parseScheduledDeliveryAt(
  eventDate: Date,
  deliveryTime: string,
): Date | null {
  const trimmed = deliveryTime.trim();
  const match24 = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  let hours: number | null = null;
  let minutes: number | null = null;

  if (match24) {
    hours = Number(match24[1]);
    minutes = Number(match24[2]);
  } else {
    const match12 = /^([1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)$/i.exec(trimmed);
    if (match12) {
      const rawHours = Number(match12[1]);
      minutes = Number(match12[2]);
      const meridiem = match12[3]?.toUpperCase();
      hours =
        meridiem === 'PM'
          ? rawHours === 12
            ? 12
            : rawHours + 12
          : rawHours === 12
            ? 0
            : rawHours;
    }
  }

  if (hours === null || minutes === null) return null;

  return new Date(
    Date.UTC(
      eventDate.getUTCFullYear(),
      eventDate.getUTCMonth(),
      eventDate.getUTCDate(),
      hours,
      minutes,
      0,
      0,
    ),
  );
}

export function computeEventAnalytics(
  snapshot: EventAnalyticsSnapshot,
  now: Date = new Date(),
): EventAnalyticsResponse {
  const { registered, selected, paid, locked, collected } =
    snapshot.funnelCounts;
  const orderedCount = snapshot.batch?.lockedCount ?? 0;

  const conversionPercent =
    locked > 0 ? round1((orderedCount / locked) * 100) : null;

  const thresholdAchieved = locked >= snapshot.minThreshold;

  const tierInfo = getTier(locked, DEFAULT_DEMO_TIERS);
  const pricePerMeal = snapshot.batch
    ? snapshot.batch.finalTierPrice
    : locked > 0
      ? tierInfo.pricePerMeal
      : null;

  const scheduledDeliveryAt = parseScheduledDeliveryAt(
    snapshot.eventDate,
    snapshot.deliveryTime,
  );
  let onTimeStatus: OnTimeHandoverStatus = 'PENDING';
  let isOnTime: boolean | null = null;
  let deltaMinutes: number | null = null;
  if (snapshot.receivedAt && scheduledDeliveryAt) {
    deltaMinutes = Math.round(
      (snapshot.receivedAt.getTime() - scheduledDeliveryAt.getTime()) / 60_000,
    );
    isOnTime = deltaMinutes <= 0;
    onTimeStatus = isOnTime ? 'ON_TIME' : 'LATE';
  }

  const totalQrAttempts =
    snapshot.qr.completedScans + snapshot.qr.duplicateAttempts;
  const qrAccuracyPercent = percent(
    snapshot.qr.completedScans,
    totalQrAttempts,
  );

  // Eligible pool includes currently ELIGIBLE items plus already CLAIMED items
  // (since claimed items had to pass eligibility first).
  const eligiblePool =
    snapshot.surplus.eligibleUnits + snapshot.surplus.claimedUnits;
  const totalSurplusUnits =
    eligiblePool +
    snapshot.surplus.ineligibleUnits +
    snapshot.surplus.pendingUnits +
    snapshot.surplus.disposedUnits;
  const surplusRecoveryPercent = percent(
    snapshot.surplus.claimedUnits,
    eligiblePool,
  );

  const mealCountUsed = snapshot.batch?.lockedCount ?? locked;
  const grossOrderValue =
    pricePerMeal !== null ? pricePerMeal * mealCountUsed : 0;
  const perMealBudgetSaving =
    pricePerMeal !== null ? snapshot.budgetPerPerson - pricePerMeal : null;
  const organiserBudgetSavings =
    perMealBudgetSaving !== null ? perMealBudgetSaving * mealCountUsed : 0;
  const platformContributionEstimate = Math.round(
    grossOrderValue * (SIMULATED_PLATFORM_CONTRIBUTION_RATE_PERCENT / 100),
  );

  const funnelPct = (count: number): number =>
    registered > 0 ? round1((count / registered) * 100) : 0;

  return {
    simulated: true,
    eventId: snapshot.eventId,
    eventName: snapshot.eventName,
    eventStatus: snapshot.eventStatus,
    deliveryTime: snapshot.deliveryTime,
    targetParticipants: snapshot.targetParticipants,
    minThreshold: snapshot.minThreshold,
    generatedAt: now.toISOString(),
    kpis: {
      lockedToOrderConversion: {
        percent:
          conversionPercent !== null ? Math.min(100, conversionPercent) : null,
        orderedCount,
        lockedCount: locked,
        tooltip:
          'Percentage of locked participants included in a placed batch order (ordered meals ÷ locked meals).',
      },
      thresholdAchieved: {
        achieved: thresholdAchieved,
        lockedCount: locked,
        minThreshold: snapshot.minThreshold,
        tooltip:
          'Whether locked participants have reached or exceeded the configured minimum threshold required to avoid cancellation.',
      },
      finalTierPrice: {
        pricePerMeal,
        tierName: locked > 0 ? tierInfo.tierName : 'No locked meals',
        isFinal: snapshot.batch !== null,
        budgetPerPerson: snapshot.budgetPerPerson,
        tooltip:
          'Retrospective per-meal batch price unlocked by the locked participant count. Finalised once the batch order is placed.',
      },
      onTimeHandover: {
        status: onTimeStatus,
        isOnTime,
        scheduledDeliveryAt: scheduledDeliveryAt?.toISOString() ?? null,
        receivedAt: snapshot.receivedAt?.toISOString() ?? null,
        deltaMinutes,
        tooltip:
          'Compares when the Campus Captain marked the batch received against the scheduled delivery time (UTC calendar date).',
      },
      qrHandoverAccuracy: {
        percent: qrAccuracyPercent,
        completedScans: snapshot.qr.completedScans,
        duplicateAttempts: snapshot.qr.duplicateAttempts,
        tooltip:
          'Valid single-use collections divided by total valid plus duplicate scan attempts: completed ÷ (completed + duplicate attempts).',
      },
      surplusRecoveryRate: {
        percent: surplusRecoveryPercent,
        claimedUnits: snapshot.surplus.claimedUnits,
        eligibleUnits: eligiblePool,
        ineligibleUnits: snapshot.surplus.ineligibleUnits,
        pendingUnits: snapshot.surplus.pendingUnits,
        disposedUnits: snapshot.surplus.disposedUnits,
        totalSurplusUnits,
        tooltip:
          'Share of safety-eligible Rescue Rack units claimed via the simulated flow (claimed ÷ eligible units).',
      },
      contributionEstimate: {
        amount: platformContributionEstimate,
        ratePercent: SIMULATED_PLATFORM_CONTRIBUTION_RATE_PERCENT,
        grossOrderValue,
        tooltip: `Simulated platform contribution estimate (${SIMULATED_PLATFORM_CONTRIBUTION_RATE_PERCENT}% illustrative take-rate on gross order value). Separate from organiser budget savings.`,
      },
    },
    funnel: [
      {
        stage: 'REGISTERED',
        label: 'Registered',
        count: registered,
        percentageOfRegistered: funnelPct(registered),
        tooltip: 'Total unique students who registered for this event.',
      },
      {
        stage: 'SELECTED',
        label: 'Selected',
        count: selected,
        percentageOfRegistered: funnelPct(selected),
        tooltip: 'Registered students who selected a meal option.',
      },
      {
        stage: 'PAID',
        label: 'Paid',
        count: paid,
        percentageOfRegistered: funnelPct(paid),
        tooltip:
          'Distinct participants with a succeeded (or later refunded) simulated payment.',
      },
      {
        stage: 'LOCKED',
        label: 'Locked',
        count: locked,
        percentageOfRegistered: funnelPct(locked),
        tooltip:
          'Participants confirmed as LOCKED or COLLECTED toward the batch pricing tier.',
      },
      {
        stage: 'COLLECTED',
        label: 'Collected',
        count: collected,
        percentageOfRegistered: funnelPct(collected),
        tooltip: 'Participants whose meal was handed over via valid QR scan.',
      },
    ],
    financials: {
      organiserBudgetSavings,
      perMealBudgetSaving,
      sponsorContribution: snapshot.sponsorContribution,
      grossOrderValue,
      collectedPaymentsTotal: snapshot.collectedPaymentsTotal,
      platformContributionEstimate,
      platformContributionRatePercent:
        SIMULATED_PLATFORM_CONTRIBUTION_RATE_PERCENT,
      mealCountUsed,
      note: ORGANISER_VS_PLATFORM_NOTE,
    },
  };
}
