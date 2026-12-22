import { SIMULATED_VENDOR_LABEL, type RfqPayload } from '@campuspulse/shared';
import { describe, expect, it, vi } from 'vitest';
import { recommendWithLlm } from './llm.js';
import {
  computeWeightedTotal,
  scoreQuotesDeterministically,
  SCORING_WEIGHTS,
  type ScoringQuoteInput,
} from './scoring.js';

const NOW = new Date('2027-02-15T10:00:00.000Z');
const VALID_UNTIL = new Date('2027-02-16T10:00:00.000Z');

const RFQ: RfqPayload = {
  eventName: 'HackNight 2027',
  targetParticipants: 150,
  budgetCeiling: 150,
  mealSlot: 'DINNER',
  deliveryTime: '20:45',
  menuChoices: 3,
  vegSplit: { veg: 90, nonVeg: 60 },
  packaging: 'sealed individual',
  receivingPoint: 'College Auditorium',
  quoteValidityHours: 24,
};

function makeQuote(
  overrides: Partial<ScoringQuoteInput> & {
    id: string;
    restaurantId: string;
    restaurantName: string;
    price150: number;
  },
): ScoringQuoteInput {
  return {
    id: overrides.id,
    restaurantId: overrides.restaurantId,
    restaurantName: overrides.restaurantName,
    tierPrices: overrides.tierPrices ?? [
      { minParticipants: 1, pricePerMeal: 160 },
      { minParticipants: 50, pricePerMeal: 150 },
      { minParticipants: 100, pricePerMeal: 140 },
      { minParticipants: 150, pricePerMeal: overrides.price150 },
    ],
    validUntil: overrides.validUntil ?? VALID_UNTIL,
    details: overrides.details ?? {
      basePrice: 160,
      capacity: overrides.capacity ?? 200,
      deliveryWindow: '20:45 (±10 mins)',
      packaging: 'sealed individual',
      substitutionPolicy: 'Equivalent swap',
      responseStatus: 'ACCEPTS',
      label: SIMULATED_VENDOR_LABEL,
      counterOffer: null,
    },
    rating: overrides.rating ?? 4.5,
    capacity: overrides.capacity ?? 200,
    vegMealCount: overrides.vegMealCount ?? 3,
    nonVegMealCount: overrides.nonVegMealCount ?? 2,
  };
}

const DEMO_QUOTES: ScoringQuoteInput[] = [
  makeQuote({
    id: '11111111-1111-4111-8111-111111111111',
    restaurantId: 'aaaa1111-1111-4111-8111-111111111111',
    restaurantName: 'Restaurant A',
    price150: 125,
    capacity: 250,
    rating: 4.5,
  }),
  makeQuote({
    id: '22222222-2222-4222-8222-222222222222',
    restaurantId: 'bbbb2222-2222-4222-8222-222222222222',
    restaurantName: 'Restaurant B',
    price150: 130,
    capacity: 200,
    rating: 4.3,
  }),
  makeQuote({
    id: '33333333-3333-4333-8333-333333333333',
    restaurantId: 'cccc3333-3333-4333-8333-333333333333',
    restaurantName: 'Restaurant C',
    price150: 135,
    capacity: 180,
    rating: 4.6,
    details: {
      basePrice: 180,
      capacity: 180,
      deliveryWindow: '20:45 (±10 mins)',
      packaging: 'sealed individual',
      substitutionPolicy: 'Chef-selected swap',
      responseStatus: 'COUNTER',
      label: SIMULATED_VENDOR_LABEL,
      counterOffer: {
        tier: 150,
        vendorCounterPrice: 142,
        revisedPrice: 135,
        reason: 'Peak surge',
        resolution: 'ACCEPTED',
      },
    },
  }),
];

describe('PulseAI deterministic scoring', () => {
  it('uses exact weights summing to 100% (40 / 20 / 20 / 20)', () => {
    expect(SCORING_WEIGHTS.priceAndValue).toBe(0.4);
    expect(SCORING_WEIGHTS.capacityAndReliability).toBe(0.2);
    expect(SCORING_WEIGHTS.menuFit).toBe(0.2);
    expect(SCORING_WEIGHTS.fulfilmentAndRisk).toBe(0.2);
    expect(
      SCORING_WEIGHTS.priceAndValue +
        SCORING_WEIGHTS.capacityAndReliability +
        SCORING_WEIGHTS.menuFit +
        SCORING_WEIGHTS.fulfilmentAndRisk,
    ).toBeCloseTo(1, 5);

    expect(
      computeWeightedTotal({
        priceAndValue: 100,
        capacityAndReliability: 50,
        menuFit: 50,
        fulfilmentAndRisk: 50,
      }),
    ).toBe(70);

    // Price change moves total twice as much as any 20%-weighted dimension
    expect(
      computeWeightedTotal({
        priceAndValue: 100,
        capacityAndReliability: 0,
        menuFit: 0,
        fulfilmentAndRisk: 0,
      }),
    ).toBe(40);
    expect(
      computeWeightedTotal({
        priceAndValue: 0,
        capacityAndReliability: 100,
        menuFit: 0,
        fulfilmentAndRisk: 0,
      }),
    ).toBe(20);
  });

  it('scores Restaurant A highest and returns 3 bullet reasons', () => {
    const output = scoreQuotesDeterministically(RFQ, DEMO_QUOTES, { now: NOW });

    expect(output.rankedQuotes).toHaveLength(3);
    expect(output.recommendation.recommendedRestaurant).toBe('Restaurant A');
    expect(output.recommendation.recommendedQuoteId).toBe(DEMO_QUOTES[0]!.id);
    expect(output.recommendation.recommendedTier).toBe(150);
    expect(output.recommendation.estimatedPrice).toBe(125);
    expect(output.recommendation.reasons).toHaveLength(3);

    for (const quote of output.rankedQuotes) {
      expect(quote.scores.total).toBe(
        computeWeightedTotal({
          priceAndValue: quote.scores.priceAndValue,
          capacityAndReliability: quote.scores.capacityAndReliability,
          menuFit: quote.scores.menuFit,
          fulfilmentAndRisk: quote.scores.fulfilmentAndRisk,
        }),
      );
    }

    // Expired quote & mismatched packaging reduces fulfilmentAndRisk score
    const degraded = scoreQuotesDeterministically(
      RFQ,
      [
        makeQuote({
          id: '44444444-4444-4444-8444-444444444444',
          restaurantId: 'dddd4444-4444-4444-8444-444444444444',
          restaurantName: 'Expired Kitchen',
          price150: 125,
          validUntil: new Date('2027-02-14T00:00:00.000Z'),
          details: {
            basePrice: 150,
            capacity: 200,
            deliveryWindow: '21:30',
            packaging: 'bulk trays',
            substitutionPolicy: 'None',
            responseStatus: 'COUNTER',
            label: SIMULATED_VENDOR_LABEL,
            counterOffer: null,
          },
        }),
      ],
      { now: NOW },
    );
    expect(degraded.recommendation.scores.fulfilmentAndRisk).toBeLessThan(35);
  });
});

describe('PulseAI LLM tool-call layer & fallback', () => {
  it('falls back to deterministic result when OPENAI_API_KEY is missing', async () => {
    const scored = scoreQuotesDeterministically(RFQ, DEMO_QUOTES, { now: NOW });
    const fetchMock = vi.fn();

    const outcome = await recommendWithLlm({
      rfq: RFQ,
      rankedQuotes: scored.rankedQuotes,
      deterministic: scored.recommendation,
      openAiApiKey: '',
      fetchImpl: fetchMock,
    });

    expect(outcome.source).toBe('deterministic-fallback');
    expect(outcome.recommendation).toEqual(scored.recommendation);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns validated tool-call recommendation when OpenAI succeeds', async () => {
    const scored = scoreQuotesDeterministically(RFQ, DEMO_QUOTES, { now: NOW });
    const llmResult = {
      ...scored.recommendation,
      reasons: [
        'Lowest 150-meal price at ₹125/meal',
        'Strong capacity (250) with 4.5★ rating',
        'Direct acceptance with sealed individual packaging',
      ],
    };

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                tool_calls: [
                  {
                    function: {
                      name: 'recommend_vendor_quote',
                      arguments: JSON.stringify(llmResult),
                    },
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    const outcome = await recommendWithLlm({
      rfq: RFQ,
      rankedQuotes: scored.rankedQuotes,
      deterministic: scored.recommendation,
      openAiApiKey: 'sk-test-fake-key',
      fetchImpl: fetchMock,
    });

    expect(outcome.source).toBe('openai-tool-call');
    expect(outcome.recommendation).toEqual(llmResult);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('falls back when OpenAI errors, returns invalid Zod JSON, or hallucinates quote ID', async () => {
    const scored = scoreQuotesDeterministically(RFQ, DEMO_QUOTES, { now: NOW });

    const errorFetch = vi
      .fn()
      .mockResolvedValue(new Response('fail', { status: 500 }));
    expect(
      (
        await recommendWithLlm({
          rfq: RFQ,
          rankedQuotes: scored.rankedQuotes,
          deterministic: scored.recommendation,
          openAiApiKey: 'sk-test-key',
          fetchImpl: errorFetch,
        })
      ).source,
    ).toBe('deterministic-fallback');

    const badJsonFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                tool_calls: [
                  {
                    function: {
                      name: 'recommend_vendor_quote',
                      arguments: JSON.stringify({ invalid: true }),
                    },
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );
    expect(
      (
        await recommendWithLlm({
          rfq: RFQ,
          rankedQuotes: scored.rankedQuotes,
          deterministic: scored.recommendation,
          openAiApiKey: 'sk-test-key',
          fetchImpl: badJsonFetch,
        })
      ).source,
    ).toBe('deterministic-fallback');

    const hallucinatedFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                tool_calls: [
                  {
                    function: {
                      name: 'recommend_vendor_quote',
                      arguments: JSON.stringify({
                        ...scored.recommendation,
                        recommendedQuoteId:
                          '99999999-9999-4999-8999-999999999999',
                      }),
                    },
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );
    expect(
      (
        await recommendWithLlm({
          rfq: RFQ,
          rankedQuotes: scored.rankedQuotes,
          deterministic: scored.recommendation,
          openAiApiKey: 'sk-test-key',
          fetchImpl: hallucinatedFetch,
        })
      ).source,
    ).toBe('deterministic-fallback');
  });
});
