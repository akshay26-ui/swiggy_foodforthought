export interface PricingTier {
  tierName: string;
  minParticipants: number;
  maxParticipants?: number | null;
  pricePerMeal: number;
}

export interface TierResolution {
  tierName: string;
  pricePerMeal: number;
  nextTierAt: number | null;
  nextTierPrice: number | null;
  metersToNext: number;
}

export interface BatchPriceSummary {
  tierName: string;
  unitPrice: number;
  lockedCount: number;
  totalBatchPrice: number;
}

/**
 * Canonical demo volume-pricing tiers from docs/CONTEXT.md:
 * - 1–49 locked  → ₹160
 * - 50–99 locked → ₹150
 * - 100–149 locked → ₹140
 * - 150+ locked  → ₹125 (capped at the 150 tier)
 */
export const DEFAULT_DEMO_TIERS: readonly PricingTier[] = [
  {
    tierName: 'Base (1–49)',
    minParticipants: 1,
    maxParticipants: 49,
    pricePerMeal: 160,
  },
  {
    tierName: 'Tier 50 (50–99)',
    minParticipants: 50,
    maxParticipants: 99,
    pricePerMeal: 150,
  },
  {
    tierName: 'Tier 100 (100–149)',
    minParticipants: 100,
    maxParticipants: 149,
    pricePerMeal: 140,
  },
  {
    tierName: 'Tier 150 (150+)',
    minParticipants: 150,
    maxParticipants: null,
    pricePerMeal: 125,
  },
];

function sortTiers(tiers: readonly PricingTier[]): PricingTier[] {
  if (tiers.length === 0) {
    throw new Error('At least one pricing tier is required');
  }
  return [...tiers].sort((a, b) => a.minParticipants - b.minParticipants);
}

/**
 * Pure function resolving the active volume pricing tier for a locked count.
 * Caps at the highest configured tier (e.g. 151 resolves to the 150 tier).
 */
export function getTier(
  lockedCount: number,
  tiers: readonly PricingTier[] = DEFAULT_DEMO_TIERS,
): TierResolution {
  if (!Number.isFinite(lockedCount) || lockedCount < 0) {
    throw new Error('lockedCount must be a non-negative finite number');
  }

  const sorted = sortTiers(tiers);
  const count = Math.floor(lockedCount);

  let activeIndex = 0;
  for (let i = 0; i < sorted.length; i += 1) {
    const tier = sorted[i]!;
    if (count >= tier.minParticipants) {
      activeIndex = i;
    } else {
      break;
    }
  }

  const activeTier = sorted[activeIndex]!;
  const nextTier = sorted[activeIndex + 1] ?? null;

  return {
    tierName: activeTier.tierName,
    pricePerMeal: activeTier.pricePerMeal,
    nextTierAt: nextTier ? nextTier.minParticipants : null,
    nextTierPrice: nextTier ? nextTier.pricePerMeal : null,
    metersToNext: nextTier ? Math.max(0, nextTier.minParticipants - count) : 0,
  };
}

/**
 * Applies the achieved tier price uniformly across the whole batch
 * (retrospective pricing).
 */
export function finalBatchPrice(
  lockedCount: number,
  tiers: readonly PricingTier[] = DEFAULT_DEMO_TIERS,
): BatchPriceSummary {
  const tier = getTier(lockedCount, tiers);
  const count = Math.floor(lockedCount);

  return {
    tierName: tier.tierName,
    unitPrice: tier.pricePerMeal,
    lockedCount: count,
    totalBatchPrice: tier.pricePerMeal * count,
  };
}
