import {
  SIMULATED_VENDOR_LABEL,
  type CounterOfferHistory,
  type QuoteStatus,
  type RfqPayload,
  type TierPrice,
  type VendorBidDetails,
} from '@campuspulse/shared';

export interface SeededRestaurantInfo {
  id: string;
  name: string;
  rating: string | null;
  capacity: number;
}

export interface GeneratedVendorBid {
  restaurantId: string;
  restaurantName: string;
  status: QuoteStatus;
  tierPrices: TierPrice[];
  validUntil: Date;
  score: string;
  simulated: true;
  provider: 'SIMULATED_VENDOR_BIDS';
  isSimulated: true;
  details: VendorBidDetails;
}

interface DemoBidProfile {
  basePrice: number;
  price50: number;
  price100: number;
  price150: number;
  deliveryOffsetMinutes: string;
  substitutionPolicy: string;
  responseStatus: 'ACCEPTS' | 'COUNTER';
  quoteStatus: QuoteStatus;
  counterOffer: CounterOfferHistory | null;
}

/**
 * Canonical demo bid profiles matching docs/CONTEXT.md and IMPLEMENTATION_PLAN.md:
 * - Restaurant A: base ₹160 → 50: ₹150, 100: ₹140, 150: ₹125
 * - Restaurant B: base ₹150 → 50: ₹145, 100: ₹135, 150: ₹130
 * - Restaurant C: base ₹180 → 50: ₹155, 100: ₹145, 150: ₹135 (counter-offer scenario)
 */
const DEMO_BID_PROFILES: readonly DemoBidProfile[] = [
  {
    basePrice: 160,
    price50: 150,
    price100: 140,
    price150: 125,
    deliveryOffsetMinutes: '±10 mins',
    substitutionPolicy:
      'Equivalent veg/non-veg dish substituted at no extra charge if out of stock',
    responseStatus: 'ACCEPTS',
    quoteStatus: 'PENDING',
    counterOffer: null,
  },
  {
    basePrice: 150,
    price50: 145,
    price100: 135,
    price150: 130,
    deliveryOffsetMinutes: '±15 mins',
    substitutionPolicy: 'Partial credit or equivalent combo swap on approval',
    responseStatus: 'ACCEPTS',
    quoteStatus: 'PENDING',
    counterOffer: null,
  },
  {
    basePrice: 180,
    price50: 155,
    price100: 145,
    price150: 135,
    deliveryOffsetMinutes: '±10 mins',
    substitutionPolicy:
      'Chef-selected equivalent item with prior organiser confirmation',
    responseStatus: 'COUNTER',
    quoteStatus: 'COUNTERED',
    counterOffer: {
      tier: 150,
      vendorCounterPrice: 142,
      revisedPrice: 135,
      reason:
        'Vendor raised 150-tier price to ₹142 due to peak dinner rush, then accepted revised ₹135/meal for consolidated sealed drop-off.',
      resolution: 'ACCEPTED',
    },
  },
  {
    basePrice: 170,
    price50: 152,
    price100: 142,
    price150: 132,
    deliveryOffsetMinutes: '±20 mins',
    substitutionPolicy: 'Equivalent biryani/bowl substitution only',
    responseStatus: 'ACCEPTS',
    quoteStatus: 'PENDING',
    counterOffer: null,
  },
  {
    basePrice: 155,
    price50: 148,
    price100: 138,
    price150: 128,
    deliveryOffsetMinutes: '±15 mins',
    substitutionPolicy: 'Pro-rata refund or equivalent noodle/rice box swap',
    responseStatus: 'ACCEPTS',
    quoteStatus: 'PENDING',
    counterOffer: null,
  },
];

function computeScore(
  profile: DemoBidProfile,
  restaurant: SeededRestaurantInfo,
  rfq: RfqPayload,
): string {
  const priceSavings = Math.max(0, rfq.budgetCeiling - profile.price150);
  const ratingNum = restaurant.rating
    ? Number.parseFloat(restaurant.rating)
    : 4;
  const capacityBonus = restaurant.capacity >= rfq.targetParticipants ? 15 : 5;
  const rawScore = Math.min(
    100,
    50 + priceSavings * 1.2 + ratingNum * 3 + capacityBonus * 0.4,
  );
  return rawScore.toFixed(2);
}

/**
 * Generates 3–5 simulated vendor bids from seeded restaurants for a given RFQ.
 * Every bid carries `isSimulated: true` and label `"Simulated vendor response"`.
 */
export function generateSimulatedVendorBids(
  rfq: RfqPayload,
  restaurants: readonly SeededRestaurantInfo[],
  options?: { now?: Date },
): GeneratedVendorBid[] {
  if (restaurants.length < 3) {
    throw new Error(
      `Simulated vendor bid engine requires at least 3 restaurants (received ${restaurants.length})`,
    );
  }

  const selected = restaurants.slice(0, 5);
  const now = options?.now ?? new Date();
  const validUntil = new Date(
    now.getTime() + rfq.quoteValidityHours * 60 * 60 * 1000,
  );

  return selected.map((restaurant, index) => {
    const profile = DEMO_BID_PROFILES[index]!;
    const tierPrices: TierPrice[] = [
      { minParticipants: 1, pricePerMeal: profile.basePrice },
      { minParticipants: 50, pricePerMeal: profile.price50 },
      { minParticipants: 100, pricePerMeal: profile.price100 },
      { minParticipants: 150, pricePerMeal: profile.price150 },
    ];

    const details: VendorBidDetails = {
      basePrice: profile.basePrice,
      capacity: restaurant.capacity,
      deliveryWindow: `${rfq.deliveryTime} (${profile.deliveryOffsetMinutes})`,
      packaging: rfq.packaging,
      substitutionPolicy: profile.substitutionPolicy,
      responseStatus: profile.responseStatus,
      label: SIMULATED_VENDOR_LABEL,
      counterOffer: profile.counterOffer,
    };

    return {
      restaurantId: restaurant.id,
      restaurantName: restaurant.name,
      status: profile.quoteStatus,
      tierPrices,
      validUntil,
      score: computeScore(profile, restaurant, rfq),
      simulated: true,
      provider: 'SIMULATED_VENDOR_BIDS',
      isSimulated: true,
      details,
    };
  });
}
