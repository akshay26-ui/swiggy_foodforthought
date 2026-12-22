import { z } from 'zod';
import { IsoDateTimeSchema, TierPriceSchema, UuidSchema } from './common.js';
import { EventStatusSchema, QuoteStatusSchema } from './enums.js';
import { MenuMealItemSchema } from './events.js';

export const SIMULATED_VENDOR_LABEL = 'Simulated vendor response' as const;

export const CounterOfferHistorySchema = z.object({
  tier: z.number().int().positive(),
  vendorCounterPrice: z.number().int().positive(),
  revisedPrice: z.number().int().positive(),
  reason: z.string().min(1),
  resolution: z.literal('ACCEPTED'),
});

export const VendorBidDetailsSchema = z.object({
  basePrice: z.number().int().positive(),
  capacity: z.number().int().positive(),
  deliveryWindow: z.string().min(1),
  packaging: z.string().min(1),
  substitutionPolicy: z.string().min(1),
  responseStatus: z.enum(['ACCEPTS', 'COUNTER']),
  label: z.literal(SIMULATED_VENDOR_LABEL),
  counterOffer: CounterOfferHistorySchema.nullable(),
});

export const NegotiateQuotesRequestSchema = z.object({
  restaurantIds: z.array(UuidSchema).min(1).max(10).optional(),
  dietaryPreferences: z
    .object({
      vegetarianRequired: z.boolean().default(true),
      individualPackaging: z.boolean().default(true),
    })
    .optional(),
});

export const RestaurantQuoteSchema = z.object({
  id: UuidSchema,
  eventId: UuidSchema,
  restaurantId: UuidSchema,
  restaurantName: z.string().min(1),
  status: QuoteStatusSchema,
  tierPrices: z.array(TierPriceSchema).min(1),
  validUntil: IsoDateTimeSchema,
  score: z.number().nonnegative().nullable(),
  isSimulated: z.literal(true),
  label: z.literal(SIMULATED_VENDOR_LABEL),
  details: VendorBidDetailsSchema.nullable(),
  createdAt: IsoDateTimeSchema,
});

export const ScoreDimensionsSchema = z.object({
  priceAndValue: z.number().min(0).max(100),
  capacityAndReliability: z.number().min(0).max(100),
  menuFit: z.number().min(0).max(100),
  fulfilmentAndRisk: z.number().min(0).max(100),
  total: z.number().min(0).max(100),
});

export const ScoredQuoteSchema = z.object({
  quoteId: UuidSchema,
  restaurantId: UuidSchema,
  restaurantName: z.string().min(1),
  recommendedTier: z.number().int().positive(),
  estimatedPrice: z.number().int().nonnegative(),
  scores: ScoreDimensionsSchema,
});

export const RecommendationResultSchema = z.object({
  recommendedQuoteId: UuidSchema,
  recommendedRestaurant: z.string().min(1),
  scores: ScoreDimensionsSchema,
  reasons: z.array(z.string().min(1)).length(3),
  recommendedTier: z.number().int().positive(),
  estimatedPrice: z.number().int().nonnegative(),
});

export const RecommendationResponseSchema = RecommendationResultSchema.extend({
  simulated: z.literal(true),
  eventId: UuidSchema,
  source: z.enum(['openai-tool-call', 'deterministic-fallback']),
  rankedQuotes: z.array(ScoredQuoteSchema),
});

export const QuoteRecommendationSchema = z.object({
  recommendedQuoteId: UuidSchema,
  recommendedRestaurantId: UuidSchema,
  recommendedRestaurantName: z.string().min(1),
  reasons: z.array(z.string().min(1)).min(1),
  recommendedTier: z.number().int().positive(),
  estimatedPrice: z.number().int().nonnegative(),
});

export const NegotiateQuotesResponseSchema = z.object({
  simulated: z.literal(true),
  eventId: UuidSchema,
  quotes: z.array(RestaurantQuoteSchema),
  recommendation: QuoteRecommendationSchema.nullable(),
});

export const GetQuotesResponseSchema = z.object({
  simulated: z.literal(true),
  eventId: UuidSchema,
  quotes: z.array(RestaurantQuoteSchema),
});

export const ApproveQuoteRequestSchema = z.object({
  quoteId: UuidSchema,
  approvedMealIds: z.array(UuidSchema).min(1),
});

export const ApproveQuoteResponseSchema = z.object({
  eventId: UuidSchema,
  eventStatus: EventStatusSchema,
  approvedQuote: RestaurantQuoteSchema,
});

export const QuoteMealsResponseSchema = z.object({
  quoteId: UuidSchema,
  restaurantId: UuidSchema,
  meals: z.array(MenuMealItemSchema),
});
