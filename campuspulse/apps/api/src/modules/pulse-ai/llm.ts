import {
  RecommendationResultSchema,
  type RecommendationResult,
  type RfqPayload,
  type ScoredQuote,
} from '@campuspulse/shared';
import { z } from 'zod';

export type RecommendationSource =
  'openai-tool-call' | 'deterministic-fallback';

export interface LlmRecommendationOutcome {
  recommendation: RecommendationResult;
  source: RecommendationSource;
}

export interface RecommendWithLlmInput {
  rfq: RfqPayload;
  rankedQuotes: readonly ScoredQuote[];
  deterministic: RecommendationResult;
  openAiApiKey?: string;
  model?: string;
  fetchImpl?: typeof fetch;
}

const DEFAULT_MODEL = 'gpt-4o-mini';

const RECOMMEND_TOOL_DEFINITION = {
  type: 'function',
  function: {
    name: 'recommend_vendor_quote',
    description:
      'Select the best vendor quote using the provided deterministic scores and return 3 concise reasons.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: [
        'recommendedQuoteId',
        'recommendedRestaurant',
        'scores',
        'reasons',
        'recommendedTier',
        'estimatedPrice',
      ],
      properties: {
        recommendedQuoteId: { type: 'string' },
        recommendedRestaurant: { type: 'string' },
        scores: {
          type: 'object',
          additionalProperties: false,
          required: [
            'priceAndValue',
            'capacityAndReliability',
            'menuFit',
            'fulfilmentAndRisk',
            'total',
          ],
          properties: {
            priceAndValue: { type: 'number' },
            capacityAndReliability: { type: 'number' },
            menuFit: { type: 'number' },
            fulfilmentAndRisk: { type: 'number' },
            total: { type: 'number' },
          },
        },
        reasons: {
          type: 'array',
          minItems: 3,
          maxItems: 3,
          items: { type: 'string' },
        },
        recommendedTier: { type: 'integer' },
        estimatedPrice: { type: 'integer' },
      },
    },
  },
} as const;

const OpenAiToolCallResponseSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z
          .object({
            tool_calls: z
              .array(
                z.object({
                  function: z
                    .object({
                      name: z.string().optional(),
                      arguments: z.string().optional(),
                    })
                    .optional(),
                }),
              )
              .optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

/**
 * Enhances deterministic scored quotes using OpenAI tool calling.
 * Always falls back cleanly to the deterministic recommendation with
 * `source: "deterministic-fallback"` if the API key is missing, the call
 * fails, or the returned JSON fails Zod validation.
 */
export async function recommendWithLlm(
  input: RecommendWithLlmInput,
): Promise<LlmRecommendationOutcome> {
  const apiKey = input.openAiApiKey?.trim();
  if (!apiKey) {
    return {
      recommendation: input.deterministic,
      source: 'deterministic-fallback',
    };
  }

  const fetchFn = input.fetchImpl ?? fetch;
  const candidateIds = new Set(input.rankedQuotes.map((q) => q.quoteId));

  try {
    const response = await fetchFn(
      'https://api.openai.com/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: input.model ?? DEFAULT_MODEL,
          temperature: 0,
          messages: [
            {
              role: 'system',
              content:
                'You are PulseAI, a campus event catering advisor. Evaluate the provided pre-scored quotes (weights: price 40%, capacity/reliability 20%, menu fit 20%, fulfilment/risk 20%) and invoke recommend_vendor_quote with exactly 3 concise bullet reasons.',
            },
            {
              role: 'user',
              content: JSON.stringify({
                rfq: input.rfq,
                scoredQuotes: input.rankedQuotes,
              }),
            },
          ],
          tools: [RECOMMEND_TOOL_DEFINITION],
          tool_choice: {
            type: 'function',
            function: { name: 'recommend_vendor_quote' },
          },
        }),
      },
    );

    if (!response.ok) {
      return {
        recommendation: input.deterministic,
        source: 'deterministic-fallback',
      };
    }

    const rawBody: unknown = await response.json();
    const parsedEnvelope = OpenAiToolCallResponseSchema.safeParse(rawBody);
    const rawArgs = parsedEnvelope.success
      ? parsedEnvelope.data.choices?.[0]?.message?.tool_calls?.[0]?.function
          ?.arguments
      : undefined;
    if (!rawArgs) {
      return {
        recommendation: input.deterministic,
        source: 'deterministic-fallback',
      };
    }

    const parsedJson: unknown = JSON.parse(rawArgs);
    const validated = RecommendationResultSchema.safeParse(parsedJson);
    if (
      !validated.success ||
      !candidateIds.has(validated.data.recommendedQuoteId)
    ) {
      return {
        recommendation: input.deterministic,
        source: 'deterministic-fallback',
      };
    }

    return {
      recommendation: validated.data,
      source: 'openai-tool-call',
    };
  } catch {
    return {
      recommendation: input.deterministic,
      source: 'deterministic-fallback',
    };
  }
}
