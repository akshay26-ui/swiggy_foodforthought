import type {
  RecommendationResult,
  RfqPayload,
  ScoredQuote,
  ScoreDimensions,
  TierPrice,
  VendorBidDetails,
} from '@campuspulse/shared';

export const SCORING_WEIGHTS = {
  priceAndValue: 0.4,
  capacityAndReliability: 0.2,
  menuFit: 0.2,
  fulfilmentAndRisk: 0.2,
} as const;

export interface ScoringQuoteInput {
  id: string;
  restaurantId: string;
  restaurantName: string;
  tierPrices: TierPrice[];
  validUntil: Date;
  details: VendorBidDetails | null;
  rating: number | null;
  capacity: number;
  vegMealCount: number;
  nonVegMealCount: number;
}

export interface ScoringOutput {
  rankedQuotes: ScoredQuote[];
  recommendation: RecommendationResult;
}

function clamp(value: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function resolveTierForTarget(
  tierPrices: readonly TierPrice[],
  targetParticipants: number,
): TierPrice {
  const sorted = [...tierPrices].sort(
    (a, b) => a.minParticipants - b.minParticipants,
  );
  if (sorted.length === 0) {
    throw new Error('Quote must include at least one tier price');
  }

  let selected = sorted[0]!;
  for (const tier of sorted) {
    if (tier.minParticipants <= targetParticipants) {
      selected = tier;
    } else {
      break;
    }
  }
  return selected;
}

export function computeWeightedTotal(
  dimensions: Omit<ScoreDimensions, 'total'>,
): number {
  return round2(
    dimensions.priceAndValue * SCORING_WEIGHTS.priceAndValue +
      dimensions.capacityAndReliability *
        SCORING_WEIGHTS.capacityAndReliability +
      dimensions.menuFit * SCORING_WEIGHTS.menuFit +
      dimensions.fulfilmentAndRisk * SCORING_WEIGHTS.fulfilmentAndRisk,
  );
}

function scorePriceAndValue(
  estimatedPrice: number,
  budgetCeiling: number,
  minPrice: number,
  maxPrice: number,
): number {
  const vsBudget =
    estimatedPrice <= budgetCeiling
      ? 70 +
        Math.min(30, ((budgetCeiling - estimatedPrice) / budgetCeiling) * 100)
      : 70 - ((estimatedPrice - budgetCeiling) / budgetCeiling) * 120;

  const relativeScore =
    maxPrice === minPrice
      ? 100
      : ((maxPrice - estimatedPrice) / (maxPrice - minPrice)) * 100;

  return round2(clamp(vsBudget * 0.6 + relativeScore * 0.4));
}

function scoreCapacityAndReliability(
  capacity: number,
  targetParticipants: number,
  rating: number | null,
): number {
  const capacityScore =
    capacity >= targetParticipants * 1.2
      ? 100
      : capacity >= targetParticipants
        ? 85
        : clamp((capacity / targetParticipants) * 80);

  const normalizedRating = clamp(((rating ?? 4.0) / 5) * 100);
  return round2(clamp(capacityScore * 0.6 + normalizedRating * 0.4));
}

function scoreMenuFit(
  vegMealCount: number,
  nonVegMealCount: number,
  rfq: RfqPayload,
): number {
  const requiresVeg = !rfq.vegSplit || rfq.vegSplit.veg > 0;
  const requiresNonVeg = !rfq.vegSplit || rfq.vegSplit.nonVeg > 0;

  const vegScore = requiresVeg
    ? vegMealCount >= 2
      ? 100
      : vegMealCount === 1
        ? 60
        : 15
    : 80;
  const nonVegScore = requiresNonVeg ? (nonVegMealCount >= 1 ? 100 : 20) : 80;
  const totalMeals = vegMealCount + nonVegMealCount;
  const breadthScore = clamp((totalMeals / Math.max(1, rfq.menuChoices)) * 100);

  return round2(
    clamp(vegScore * 0.4 + nonVegScore * 0.35 + breadthScore * 0.25),
  );
}

function scoreFulfilmentAndRisk(
  quote: ScoringQuoteInput,
  rfq: RfqPayload,
  now: Date,
): number {
  const packagingScore =
    quote.details?.packaging.toLowerCase() === rfq.packaging.toLowerCase()
      ? 100
      : 40;
  const validityScore = quote.validUntil.getTime() > now.getTime() ? 100 : 0;
  const negotiationScore =
    quote.details?.responseStatus === 'ACCEPTS'
      ? 100
      : quote.details?.counterOffer?.resolution === 'ACCEPTED'
        ? 75
        : 50;

  return round2(
    clamp(
      packagingScore * 0.4 + validityScore * 0.35 + negotiationScore * 0.25,
    ),
  );
}

/**
 * Pure deterministic scoring engine for PulseAI vendor quote comparison.
 * Weights: Price & Value 40%, Capacity & Reliability 20%, Menu Fit 20%,
 * Fulfilment & Risk 20%.
 */
export function scoreQuotesDeterministically(
  rfq: RfqPayload,
  quotes: readonly ScoringQuoteInput[],
  options?: { now?: Date },
): ScoringOutput {
  if (quotes.length === 0) {
    throw new Error(
      'At least one quote is required to compute a recommendation',
    );
  }

  const now = options?.now ?? new Date();
  const resolved = quotes.map((quote) => ({
    quote,
    tier: resolveTierForTarget(quote.tierPrices, rfq.targetParticipants),
  }));

  const prices = resolved.map((entry) => entry.tier.pricePerMeal);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);

  const scored: ScoredQuote[] = resolved.map(({ quote, tier }) => {
    const dimensions = {
      priceAndValue: scorePriceAndValue(
        tier.pricePerMeal,
        rfq.budgetCeiling,
        minPrice,
        maxPrice,
      ),
      capacityAndReliability: scoreCapacityAndReliability(
        quote.capacity,
        rfq.targetParticipants,
        quote.rating,
      ),
      menuFit: scoreMenuFit(quote.vegMealCount, quote.nonVegMealCount, rfq),
      fulfilmentAndRisk: scoreFulfilmentAndRisk(quote, rfq, now),
    };

    const total = computeWeightedTotal(dimensions);

    return {
      quoteId: quote.id,
      restaurantId: quote.restaurantId,
      restaurantName: quote.restaurantName,
      recommendedTier: tier.minParticipants,
      estimatedPrice: tier.pricePerMeal,
      scores: {
        ...dimensions,
        total,
      },
    };
  });

  scored.sort((a, b) => {
    if (b.scores.total !== a.scores.total) {
      return b.scores.total - a.scores.total;
    }
    if (a.estimatedPrice !== b.estimatedPrice) {
      return a.estimatedPrice - b.estimatedPrice;
    }
    return a.restaurantName.localeCompare(b.restaurantName);
  });

  const winner = scored[0]!;
  const winnerInput = quotes.find((q) => q.id === winner.quoteId)!;
  const savingsVsBudget = rfq.budgetCeiling - winner.estimatedPrice;

  const priceReason =
    savingsVsBudget >= 0
      ? `₹${winner.estimatedPrice}/meal at ${winner.recommendedTier} meals saves ₹${savingsVsBudget}/meal vs your ₹${rfq.budgetCeiling} budget ceiling`
      : `Best weighted offer at ₹${winner.estimatedPrice}/meal for ${winner.recommendedTier} meals (₹${Math.abs(savingsVsBudget)} above budget ceiling)`;

  const capacityReason = `Capacity of ${winnerInput.capacity} meals handles ${rfq.targetParticipants} target participants${
    winnerInput.rating !== null
      ? ` (${winnerInput.rating.toFixed(1)}★ demo rating)`
      : ''
  }`;

  const fulfilmentReason =
    winnerInput.details?.packaging.toLowerCase() === rfq.packaging.toLowerCase()
      ? `Matches "${rfq.packaging}" packaging and delivers in ${winnerInput.details.deliveryWindow}`
      : `Covers ${winnerInput.vegMealCount} veg and ${winnerInput.nonVegMealCount} non-veg options with clear substitution terms`;

  const recommendation: RecommendationResult = {
    recommendedQuoteId: winner.quoteId,
    recommendedRestaurant: winner.restaurantName,
    scores: winner.scores,
    reasons: [priceReason, capacityReason, fulfilmentReason],
    recommendedTier: winner.recommendedTier,
    estimatedPrice: winner.estimatedPrice,
  };

  return {
    rankedQuotes: scored,
    recommendation,
  };
}
