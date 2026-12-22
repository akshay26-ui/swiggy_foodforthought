import type { EventDetailResponse, RestaurantQuote } from '@campuspulse/shared';
import {
  Badge,
  Box,
  Button,
  Checkbox,
  Flex,
  Heading,
  Progress,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
} from '@chakra-ui/react';
import { Clock, Sparkles, Store } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  useApproveQuoteMutation,
  useEventMenuQuery,
  useEventQuotesQuery,
  useEventRecommendationQuery,
  useNegotiateEventMutation,
  useQuoteMealsQuery,
} from '../hooks/useApiQueries';
import { ApiClientError } from '../lib/api-client';
import { SimulatedBanner } from './SimulatedBanner';
import { RestaurantCard, SimulatedBadge } from './ui';

type NegotiationStage =
  'idle' | 'requesting' | 'receiving_bids' | 'scoring' | 'done' | 'error';

const STAGE_PROGRESS: Record<
  NegotiationStage,
  { value: number; label: string }
> = {
  idle: { value: 0, label: 'Ready to negotiate' },
  requesting: {
    value: 30,
    label: 'Requesting: sending structured RFQ to simulated vendors...',
  },
  receiving_bids: {
    value: 65,
    label: 'Receiving bids: collecting tiered quotes & counter-offers...',
  },
  scoring: {
    value: 92,
    label: 'Scoring: ranking price, capacity, menu fit & risk...',
  },
  done: {
    value: 100,
    label: 'Negotiation complete — review PulseAI recommendation below.',
  },
  error: { value: 0, label: 'Negotiation failed.' },
};

function formatCountdown(
  validUntilIso: string,
  nowMs: number,
): {
  text: string;
  expired: boolean;
} {
  const diffMs = new Date(validUntilIso).getTime() - nowMs;
  if (Number.isNaN(diffMs) || diffMs <= 0) {
    return { text: 'Expired', expired: true };
  }
  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    text: `${hours}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s left`,
    expired: false,
  };
}

function QuoteStatusPill({ status }: { status: RestaurantQuote['status'] }) {
  const palette =
    status === 'ACCEPTED'
      ? { bg: 'status.successBg', color: 'status.successFg' }
      : status === 'COUNTERED'
        ? { bg: 'status.warningBg', color: 'status.warningFg' }
        : status === 'REJECTED' || status === 'EXPIRED'
          ? { bg: 'status.dangerBg', color: 'status.dangerFg' }
          : { bg: 'accent.subtle', color: 'fg.link' };

  return (
    <Badge
      bg={palette.bg}
      color={palette.color}
      fontSize="2xs"
      px={2}
      py={0.5}
      borderRadius="full"
    >
      {status}
    </Badge>
  );
}

export function DealDeskTab({ event }: { event: EventDetailResponse }) {
  const [stage, setStage] = useState<NegotiationStage>('idle');
  const [selectedQuoteId, setSelectedQuoteId] = useState<string | null>(null);
  const [selectedMealIds, setSelectedMealIds] = useState<string[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const quotesQuery = useEventQuotesQuery(event.id);
  const quotes = quotesQuery.data?.quotes ?? [];
  const hasQuotes = quotes.length > 0;

  const recommendationQuery = useEventRecommendationQuery(event.id, hasQuotes);
  const recommendation = recommendationQuery.data;

  const negotiateMutation = useNegotiateEventMutation(event.id);
  const approveMutation = useApproveQuoteMutation(event.id);
  const approvedMenuQuery = useEventMenuQuery(event.id);

  // Pick a sensible active quote without cascading effect state writes
  const activeQuoteId =
    selectedQuoteId ??
    recommendation?.recommendedQuoteId ??
    quotes.find((q) => q.status === 'ACCEPTED')?.id ??
    quotes[0]?.id ??
    null;

  const mealsQuery = useQuoteMealsQuery(event.id, activeQuoteId);

  // Live countdown ticker for quote validity
  useEffect(() => {
    if (!hasQuotes) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasQuotes]);

  const canNegotiate =
    event.status === 'OPEN' || event.status === 'NEGOTIATING';
  const canApprove = event.status === 'NEGOTIATING';

  const handleRunNegotiation = async () => {
    negotiateMutation.reset();
    approveMutation.reset();
    setSelectedQuoteId(null);
    setSelectedMealIds([]);
    setStage('requesting');

    try {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 350));
      setStage('receiving_bids');
      await negotiateMutation.mutateAsync();
      setStage('scoring');
      await recommendationQuery.refetch();
      setStage('done');
    } catch {
      setStage('error');
    }
  };

  const handleSelectQuote = (quoteId: string) => {
    if (quoteId !== activeQuoteId) {
      setSelectedQuoteId(quoteId);
      setSelectedMealIds([]);
      approveMutation.reset();
    }
  };

  const toggleMeal = (mealId: string, checked: boolean) => {
    setSelectedMealIds((prev) =>
      checked
        ? prev.includes(mealId)
          ? prev
          : [...prev, mealId]
        : prev.filter((id) => id !== mealId),
    );
  };

  const handleApproveDeal = () => {
    if (!activeQuoteId || selectedMealIds.length === 0) return;
    approveMutation.mutate({
      quoteId: activeQuoteId,
      approvedMealIds: selectedMealIds,
    });
  };

  const negotiateError =
    negotiateMutation.error instanceof ApiClientError
      ? negotiateMutation.error.message
      : negotiateMutation.error
        ? 'Failed to run PulseAI negotiation.'
        : null;

  const approveError =
    approveMutation.error instanceof ApiClientError
      ? approveMutation.error.message
      : approveMutation.error
        ? 'Failed to approve quote.'
        : null;

  const activeQuote = quotes.find((q) => q.id === activeQuoteId) ?? null;

  return (
    <Stack gap={6}>
      <SimulatedBanner
        provider="SIMULATED_VENDOR_BIDS"
        message="Vendor bids, RFQ responses, and counter-offers on this Deal Desk are simulated — no live restaurants are contacted."
      />
      {/* Action Header + Progress Animation */}
      <Box
        p={6}
        bg="bg.surface"
        border="1px solid"
        borderColor="border.subtle"
        borderRadius="xl"
      >
        <Flex
          justify="space-between"
          align={{ base: 'start', md: 'center' }}
          gap={4}
          direction={{ base: 'column', md: 'row' }}
        >
          <Box>
            <Flex align="center" gap={2.5} mb={1} flexWrap="wrap">
              <Heading size="md">PulseAI Deal Desk</Heading>
              <SimulatedBadge label="SIMULATED" />
            </Flex>
            <Text color="fg.muted" fontSize="sm">
              Generate a structured RFQ, simulate 3–5 restaurant quotes, score
              offers, and approve your menu.
            </Text>
          </Box>

          <Button
            bg="accent.solid"
            color="fg.onBrand"
            _hover={{ bg: 'accent.hover' }}
            disabled={!canNegotiate}
            loading={
              stage === 'requesting' ||
              stage === 'receiving_bids' ||
              stage === 'scoring'
            }
            onClick={() => void handleRunNegotiation()}
          >
            Run PulseAI negotiation
          </Button>
        </Flex>

        {!canNegotiate && event.status === 'DRAFT' && (
          <Text fontSize="xs" color="sim.fg" mt={3}>
            Publish this event from the Overview tab before running negotiation.
          </Text>
        )}

        {stage !== 'idle' && (
          <Box mt={5}>
            <Flex
              justify="space-between"
              fontSize="xs"
              mb={1.5}
              color="fg.muted"
            >
              <Text>{STAGE_PROGRESS[stage].label}</Text>
              <Text>{STAGE_PROGRESS[stage].value}%</Text>
            </Flex>
            <Progress.Root
              value={STAGE_PROGRESS[stage].value}
              max={100}
              size="sm"
            >
              <Progress.Track bg="bg.elevated" borderRadius="full">
                <Progress.Range
                  bg={
                    stage === 'done'
                      ? 'green.400'
                      : stage === 'error'
                        ? 'red.400'
                        : 'accent.solid'
                  }
                  borderRadius="full"
                  transition="width 0.3s ease"
                />
              </Progress.Track>
            </Progress.Root>
            <Flex
              gap={4}
              mt={2}
              fontSize="2xs"
              color="fg.muted"
              flexWrap="wrap"
            >
              {(['requesting', 'receiving_bids', 'scoring'] as const).map(
                (step) => {
                  const active = stage === step;
                  const completed =
                    stage === 'done' ||
                    (stage === 'receiving_bids' && step === 'requesting') ||
                    (stage === 'scoring' &&
                      (step === 'requesting' || step === 'receiving_bids'));
                  return (
                    <Text
                      key={step}
                      fontWeight={active ? 'bold' : 'normal'}
                      color={
                        active
                          ? 'pulse.300'
                          : completed
                            ? 'green.300'
                            : 'fg.muted'
                      }
                    >
                      {completed ? '✓ ' : active ? '● ' : '○ '}
                      {step.replaceAll('_', ' ')}
                    </Text>
                  );
                },
              )}
            </Flex>
          </Box>
        )}

        {negotiateError && (
          <Text role="alert" color="red.300" fontSize="sm" mt={3}>
            {negotiateError}
          </Text>
        )}
      </Box>

      {/* Highlighted PulseAI Recommendation Card (4px orange left border) */}
      {recommendation && (
        <Box
          p={6}
          bg="bg.card"
          border="1px solid"
          borderColor="border.subtle"
          borderLeft="4px solid"
          borderLeftColor="accent.solid"
          borderRadius="md"
          boxShadow="soft"
        >
          <Flex
            justify="space-between"
            align="flex-start"
            gap={3}
            mb={3}
            flexWrap="wrap"
          >
            <Box>
              <Flex align="center" gap={2} mb={1.5} flexWrap="wrap">
                <Sparkles size={16} aria-hidden="true" />
                <Heading as="h2" size="md" color="fg.default">
                  PulseAI recommends
                </Heading>
                <SimulatedBadge label="SIMULATED" />
                <Badge
                  bg="bg.elevated"
                  color="fg.muted"
                  borderRadius="full"
                  px={2}
                  fontSize="2xs"
                >
                  {recommendation.source}
                </Badge>
              </Flex>
              <Heading as="h3" size="lg" color="fg.default">
                {recommendation.recommendedRestaurant}
              </Heading>
              <Text color="fg.muted" fontSize="sm">
                Estimated{' '}
                <Text
                  as="span"
                  fontWeight="800"
                  color="fg.default"
                  fontVariantNumeric="tabular-nums"
                >
                  ₹{recommendation.estimatedPrice}
                </Text>
                /meal at {recommendation.recommendedTier} meals · Weighted
                score:{' '}
                <Text
                  as="span"
                  color="fg.default"
                  fontWeight="800"
                  fontVariantNumeric="tabular-nums"
                >
                  {recommendation.scores.total.toFixed(1)} / 100
                </Text>
              </Text>
            </Box>
          </Flex>

          <SimpleGrid columns={{ base: 2, md: 4 }} gap={3} mb={4}>
            <Box p={3} bg="bg.elevated" borderRadius="md">
              <Text fontSize="2xs" color="fg.muted">
                Price &amp; Value (40%)
              </Text>
              <Text fontWeight="800" fontVariantNumeric="tabular-nums">
                {recommendation.scores.priceAndValue.toFixed(1)}
              </Text>
            </Box>
            <Box p={3} bg="bg.elevated" borderRadius="md">
              <Text fontSize="2xs" color="fg.muted">
                Capacity &amp; Rel. (20%)
              </Text>
              <Text fontWeight="800" fontVariantNumeric="tabular-nums">
                {recommendation.scores.capacityAndReliability.toFixed(1)}
              </Text>
            </Box>
            <Box p={3} bg="bg.elevated" borderRadius="md">
              <Text fontSize="2xs" color="fg.muted">
                Menu Fit (20%)
              </Text>
              <Text fontWeight="800" fontVariantNumeric="tabular-nums">
                {recommendation.scores.menuFit.toFixed(1)}
              </Text>
            </Box>
            <Box p={3} bg="bg.elevated" borderRadius="md">
              <Text fontSize="2xs" color="fg.muted">
                Fulfilment &amp; Risk (20%)
              </Text>
              <Text fontWeight="800" fontVariantNumeric="tabular-nums">
                {recommendation.scores.fulfilmentAndRisk.toFixed(1)}
              </Text>
            </Box>
          </SimpleGrid>

          <Box as="ul" pl={5} mb={3} fontSize="sm">
            {recommendation.reasons.map((reason) => (
              <Box as="li" key={reason} color="fg.default" mb={1}>
                {reason}
              </Box>
            ))}
          </Box>

          <Text fontSize="xs" color="fg.muted">
            Simulated recommendation based on demo vendor bids and scoring
            weights — not live restaurant pricing.
          </Text>
        </Box>
      )}

      {/* Restaurant Quote Cards */}
      {quotesQuery.isLoading && (
        <SimpleGrid columns={{ base: 1, lg: 3 }} gap={5}>
          <Skeleton height="280px" borderRadius="md" />
          <Skeleton height="280px" borderRadius="md" />
          <Skeleton height="280px" borderRadius="md" />
        </SimpleGrid>
      )}

      {!quotesQuery.isLoading && quotes.length === 0 && (
        <Box
          p={8}
          bg="bg.card"
          border="1px dashed"
          borderColor="border.subtle"
          borderRadius="md"
          textAlign="center"
        >
          <Flex
            w="48px"
            h="48px"
            mx="auto"
            mb={3}
            borderRadius="full"
            bg="bg.elevated"
            color="fg.muted"
            align="center"
            justify="center"
          >
            <Store size={22} aria-hidden="true" />
          </Flex>
          <Heading as="h2" size="sm" mb={1}>
            No vendor quotes yet
          </Heading>
          <Text fontSize="sm" color="fg.muted" mb={4}>
            Run PulseAI negotiation to collect simulated quotes with all-in tier
            pricing, capacity, and validity windows.
          </Text>
          <Button
            minH="44px"
            bg="accent.solid"
            color="fg.onBrand"
            disabled={!canNegotiate}
            onClick={() => void handleRunNegotiation()}
          >
            Run PulseAI negotiation
          </Button>
        </Box>
      )}

      {!quotesQuery.isLoading && quotes.length > 0 && (
        <Box>
          <Heading as="h2" size="md" mb={3}>
            Vendor Quotes ({quotes.length})
          </Heading>
          <SimpleGrid columns={{ base: 1, lg: 3 }} gap={5}>
            {quotes.map((quote) => {
              const isSelected = quote.id === activeQuoteId;
              const isRecommended =
                quote.id === recommendation?.recommendedQuoteId;
              const countdown = formatCountdown(quote.validUntil, nowMs);
              const details = quote.details;
              const basePrice =
                details?.basePrice ?? quote.tierPrices[0]?.pricePerMeal ?? 0;

              const tierRows = [
                { tierLabel: 'Base (1–49)', pricePerMeal: basePrice },
                ...quote.tierPrices
                  .filter((tier) => tier.minParticipants >= 50)
                  .map((tier) => ({
                    tierLabel: `${tier.minParticipants} meals`,
                    pricePerMeal: tier.pricePerMeal,
                  })),
              ];

              return (
                <Box
                  key={quote.id}
                  border={isSelected ? '2px solid' : '1px solid'}
                  borderColor={
                    isSelected
                      ? 'accent.solid'
                      : isRecommended
                        ? 'brand.border'
                        : 'transparent'
                  }
                  borderRadius="md"
                >
                  <RestaurantCard
                    name={quote.restaurantName}
                    rating={quote.score ?? 0}
                    ratingLabel={
                      quote.score !== null
                        ? `${quote.score.toFixed(0)}/100`
                        : 'Pending'
                    }
                    deliveryTime={
                      details?.deliveryWindow ?? event.config.deliveryTime
                    }
                    capacity={
                      details?.capacity ?? event.config.targetParticipants
                    }
                    packaging={details?.packaging ?? 'Sealed individual'}
                    tierPrices={tierRows}
                    action={
                      <Stack gap={2.5}>
                        <Flex align="center" gap={2} flexWrap="wrap">
                          <QuoteStatusPill status={quote.status} />
                          <SimulatedBadge label={quote.label} />
                          {isRecommended && (
                            <Badge
                              bg="pill.priceBg"
                              color="pill.priceFg"
                              borderRadius="full"
                              px={2}
                              fontSize="2xs"
                              fontWeight="700"
                            >
                              Top pick
                            </Badge>
                          )}
                        </Flex>

                        {/* Transparency rule: quote validity countdown shown alongside all-in price & capacity */}
                        <Flex
                          align="center"
                          gap={1.5}
                          px={2.5}
                          py={1.5}
                          borderRadius="md"
                          bg={
                            countdown.expired
                              ? 'status.dangerBg'
                              : 'banner.demoBg'
                          }
                          color={
                            countdown.expired ? 'status.dangerFg' : 'fg.default'
                          }
                          fontSize="xs"
                          fontWeight="600"
                          fontVariantNumeric="tabular-nums"
                        >
                          <Clock size={13} aria-hidden="true" />
                          <Text>Valid: {countdown.text}</Text>
                        </Flex>

                        {details?.counterOffer && (
                          <Box
                            p={2.5}
                            bg="status.warningBg"
                            border="1px solid"
                            borderColor="status.warningBorder"
                            borderRadius="md"
                          >
                            <Text
                              fontSize="2xs"
                              fontWeight="700"
                              color="status.warningFg"
                            >
                              COUNTER-OFFER ACCEPTED (₹
                              {details.counterOffer.vendorCounterPrice} → ₹
                              {details.counterOffer.revisedPrice})
                            </Text>
                            <Text fontSize="2xs" color="fg.muted">
                              {details.counterOffer.reason}
                            </Text>
                          </Box>
                        )}

                        <Button
                          size="sm"
                          variant={isSelected ? 'solid' : 'outline'}
                          bg={isSelected ? 'accent.solid' : undefined}
                          color={isSelected ? 'fg.onBrand' : 'fg.default'}
                          borderColor="border.subtle"
                          disabled={!canApprove}
                          onClick={() => handleSelectQuote(quote.id)}
                        >
                          {isSelected
                            ? 'Selected for approval'
                            : 'Select this quote'}
                        </Button>
                      </Stack>
                    }
                  />
                </Box>
              );
            })}
          </SimpleGrid>
        </Box>
      )}

      {/* Meal Multi-Select & Approve Deal */}
      {canApprove && activeQuote && (
        <Box
          p={6}
          bg="bg.surface"
          border="1px solid"
          borderColor="border.subtle"
          borderRadius="xl"
        >
          <Heading size="md" mb={1}>
            Approve menu items — {activeQuote.restaurantName}
          </Heading>
          <Text color="fg.muted" fontSize="sm" mb={4}>
            Select at least one meal to include on the approved student menu,
            then approve the deal to move this event to LOCKING.
          </Text>

          {mealsQuery.isLoading && (
            <Stack gap={2.5} mb={5}>
              <Skeleton height="48px" borderRadius="md" />
              <Skeleton height="48px" borderRadius="md" />
              <Skeleton height="48px" borderRadius="md" />
            </Stack>
          )}

          {mealsQuery.data && (
            <Stack gap={2.5} mb={5}>
              {mealsQuery.data.meals.map((meal) => {
                const checked = selectedMealIds.includes(meal.mealId);
                return (
                  <Flex
                    key={meal.mealId}
                    align="center"
                    justify="space-between"
                    p={3}
                    bg="bg.elevated"
                    border="1px solid"
                    borderColor={checked ? 'pulse.500' : 'border.subtle'}
                    borderRadius="lg"
                    gap={3}
                  >
                    <Checkbox.Root
                      checked={checked}
                      onCheckedChange={(details) =>
                        toggleMeal(meal.mealId, Boolean(details.checked))
                      }
                      colorPalette="orange"
                    >
                      <Checkbox.HiddenInput />
                      <Checkbox.Control />
                      <Checkbox.Label>
                        <Flex align="center" gap={2} flexWrap="wrap">
                          <Text fontSize="sm" fontWeight="medium">
                            {meal.name}
                          </Text>
                          <Badge
                            bg={
                              meal.isVeg
                                ? 'rgba(34, 197, 94, 0.14)'
                                : 'rgba(239, 68, 68, 0.14)'
                            }
                            color={
                              meal.isVeg
                                ? 'status.successFg'
                                : 'status.dangerFg'
                            }
                            fontSize="2xs"
                          >
                            {meal.isVeg ? 'VEG' : 'NON-VEG'}
                          </Badge>
                        </Flex>
                      </Checkbox.Label>
                    </Checkbox.Root>

                    <Text fontSize="sm" fontWeight="semibold" flexShrink={0}>
                      ₹{meal.price}
                    </Text>
                  </Flex>
                );
              })}
            </Stack>
          )}

          {approveError && (
            <Text role="alert" color="red.300" fontSize="sm" mb={3}>
              {approveError}
            </Text>
          )}

          <Button
            bg="accent.solid"
            color="fg.onBrand"
            _hover={{ bg: 'accent.hover' }}
            disabled={selectedMealIds.length === 0}
            loading={approveMutation.isPending}
            onClick={handleApproveDeal}
          >
            Approve deal ({selectedMealIds.length} selected)
          </Button>
        </Box>
      )}

      {/* Approved Menu Snapshot (post-approval) */}
      {!canApprove &&
        approvedMenuQuery.data &&
        approvedMenuQuery.data.items.length > 0 && (
          <Box
            p={6}
            bg="bg.surface"
            border="1px solid"
            borderColor="green.700"
            borderRadius="xl"
          >
            <Flex align="center" gap={2} mb={3}>
              <Heading size="md">Approved Menu</Heading>
              <Badge bg="status.successBg" color="status.successFg">
                LOCKED
              </Badge>
            </Flex>
            <Stack gap={2}>
              {approvedMenuQuery.data.items.map((meal) => (
                <Flex
                  key={meal.mealId}
                  justify="space-between"
                  p={3}
                  bg="bg.elevated"
                  borderRadius="lg"
                  fontSize="sm"
                >
                  <Text>
                    {meal.name}{' '}
                    <Text as="span" fontSize="xs" color="fg.muted">
                      ({meal.isVeg ? 'Veg' : 'Non-veg'})
                    </Text>
                  </Text>
                  <Text fontWeight="semibold">₹{meal.price}</Text>
                </Flex>
              ))}
            </Stack>
          </Box>
        )}
    </Stack>
  );
}
