import type { AnalyticsFunnelStage } from '@campuspulse/shared';
import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  Portal,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  Tooltip,
} from '@chakra-ui/react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import {
  Cell,
  Funnel,
  FunnelChart,
  LabelList,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
} from 'recharts';
import { EventStatusBadge } from '../components/EventStatusBadge';
import { SimulatedBadge } from '../components/SimulatedBadge';
import { SimulatedBanner } from '../components/SimulatedBanner';
import { useEventAnalyticsQuery } from '../hooks/useApiQueries';
import { ApiClientError } from '../lib/api-client';
import { colors } from '../theme/tokens';

const FUNNEL_COLORS = [
  colors.chart.registered,
  colors.chart.selected,
  colors.chart.paid,
  colors.chart.locked,
  colors.chart.collected,
];

function formatInr(amount: number): string {
  return `₹${new Intl.NumberFormat('en-IN').format(amount)}`;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

interface KpiCardProps {
  title: string;
  value: string;
  subtitle: string;
  tooltip: string;
  badge?: {
    label: string;
    tone: 'positive' | 'negative' | 'neutral' | 'simulated';
  };
}

function badgeColors(tone: NonNullable<KpiCardProps['badge']>['tone']) {
  switch (tone) {
    case 'positive':
      return {
        bg: 'rgba(16, 185, 129, 0.16)',
        border: 'rgba(16, 185, 129, 0.45)',
        color: 'status.successFg',
      };
    case 'negative':
      return {
        bg: 'rgba(239, 68, 68, 0.16)',
        border: 'rgba(239, 68, 68, 0.45)',
        color: 'status.dangerFg',
      };
    case 'simulated':
      return {
        bg: 'sim.bg',
        border: 'sim.border',
        color: 'sim.fg',
      };
    default:
      return {
        bg: 'rgba(148, 163, 184, 0.16)',
        border: 'rgba(148, 163, 184, 0.35)',
        color: 'night.200',
      };
  }
}

function KpiCard({ title, value, subtitle, tooltip, badge }: KpiCardProps) {
  const tone = badge ? badgeColors(badge.tone) : null;

  return (
    <Box
      p={5}
      bg="bg.surface"
      border="1px solid"
      borderColor="border.subtle"
      borderRadius="xl"
      display="flex"
      flexDirection="column"
      justifyContent="space-between"
      gap={2}
    >
      <Flex justify="space-between" align="start" gap={2}>
        <Text fontSize="xs" fontWeight="semibold" color="fg.muted">
          {title}
        </Text>
        <Tooltip.Root openDelay={120} closeDelay={80}>
          <Tooltip.Trigger asChild>
            <button
              type="button"
              aria-label={`Definition of ${title}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '18px',
                height: '18px',
                borderRadius: '9999px',
                border: `1px solid ${colors.light.muted}`,
                background: 'transparent',
                color: colors.dark.muted,
                fontSize: '11px',
                fontWeight: 600,
                lineHeight: 1,
                cursor: 'help',
                flexShrink: 0,
              }}
            >
              i
            </button>
          </Tooltip.Trigger>
          <Portal>
            <Tooltip.Positioner>
              <Tooltip.Content
                maxW="260px"
                bg="night.800"
                color="night.50"
                border="1px solid"
                borderColor="night.600"
                borderRadius="md"
                px={3}
                py={2}
                fontSize="xs"
                boxShadow="lg"
              >
                <Tooltip.Arrow>
                  <Tooltip.ArrowTip />
                </Tooltip.Arrow>
                {tooltip}
              </Tooltip.Content>
            </Tooltip.Positioner>
          </Portal>
        </Tooltip.Root>
      </Flex>

      <Flex align="baseline" gap={2} flexWrap="wrap">
        <Text fontSize="2xl" fontWeight="bold" color="fg.default">
          {value}
        </Text>
        {badge && tone && (
          <Badge
            bg={tone.bg}
            color={tone.color}
            border="1px solid"
            borderColor={tone.border}
            fontSize="2xs"
            px={2}
            py={0.5}
            borderRadius="full"
          >
            {badge.label}
          </Badge>
        )}
      </Flex>

      <Text fontSize="xs" color="fg.muted">
        {subtitle}
      </Text>
    </Box>
  );
}

interface FunnelTooltipPayloadItem {
  payload?: AnalyticsFunnelStage;
}

function FunnelCustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: FunnelTooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const stage = payload[0]?.payload;
  if (!stage) return null;

  return (
    <Box
      bg="night.800"
      border="1px solid"
      borderColor="night.600"
      borderRadius="md"
      px={3}
      py={2}
      boxShadow="lg"
      maxW="240px"
    >
      <Text fontSize="xs" fontWeight="bold" color="fg.default" mb={0.5}>
        {stage.label}
      </Text>
      <Text fontSize="sm" fontWeight="semibold" color="accent.solid">
        {stage.count} participants ({stage.percentageOfRegistered.toFixed(1)}%)
      </Text>
      <Text fontSize="xs" color="fg.muted" mt={1}>
        {stage.tooltip}
      </Text>
    </Box>
  );
}

export function EventAnalyticsPage() {
  const { id } = useParams<{ id: string }>();
  const {
    data: analytics,
    isLoading,
    isError,
    error,
    refetch,
  } = useEventAnalyticsQuery(id);

  if (isLoading) {
    return (
      <Stack gap={6}>
        <Skeleton height="40px" width="320px" />
        <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} gap={4}>
          {Array.from({ length: 7 }).map((_, idx) => (
            <Skeleton key={idx} height="122px" borderRadius="xl" />
          ))}
        </SimpleGrid>
        <Skeleton height="360px" borderRadius="xl" />
      </Stack>
    );
  }

  if (isError || !analytics) {
    const message =
      error instanceof ApiClientError
        ? error.message
        : 'Unable to load event analytics.';

    return (
      <Box
        role="alert"
        p={6}
        bg="rgba(239, 68, 68, 0.1)"
        border="1px solid"
        borderColor="rgba(239, 68, 68, 0.35)"
        borderRadius="xl"
      >
        <Heading size="sm" color="red.200" mb={1}>
          Could not load analytics
        </Heading>
        <Text color="red.200" fontSize="sm" mb={4}>
          {message}
        </Text>
        <Flex gap={2}>
          <Button
            size="sm"
            variant="outline"
            borderColor="red.300"
            color="red.200"
            onClick={() => void refetch()}
          >
            Retry
          </Button>
          {id && (
            <RouterLink to={`/organiser/events/${id}`}>
              <Button size="sm" variant="ghost" color="fg.default">
                Back to event
              </Button>
            </RouterLink>
          )}
        </Flex>
      </Box>
    );
  }

  const { kpis, funnel, financials } = analytics;
  const hasFunnelData = funnel.some((step) => step.count > 0);

  const onTimeBadge: KpiCardProps['badge'] =
    kpis.onTimeHandover.status === 'ON_TIME'
      ? { label: 'On time', tone: 'positive' }
      : kpis.onTimeHandover.status === 'LATE'
        ? {
            label: `${kpis.onTimeHandover.deltaMinutes ?? 0}m late`,
            tone: 'negative',
          }
        : { label: 'Pending receipt', tone: 'neutral' };

  const onTimeDisplay =
    kpis.onTimeHandover.status === 'ON_TIME'
      ? 'Yes'
      : kpis.onTimeHandover.status === 'LATE'
        ? 'No'
        : 'Pending';

  const onTimeSubtitle = kpis.onTimeHandover.receivedAt
    ? `Received ${formatDateTime(kpis.onTimeHandover.receivedAt)} (target ${analytics.deliveryTime})`
    : `Scheduled for ${analytics.deliveryTime}`;

  return (
    <Stack gap={6}>
      <Flex justify="space-between" align="start" flexWrap="wrap" gap={4}>
        <Box>
          <Flex align="center" gap={3} flexWrap="wrap" mb={1.5}>
            <Heading as="h1" size="xl">
              {analytics.eventName} · Analytics
            </Heading>
            <EventStatusBadge status={analytics.eventStatus} />
            <SimulatedBadge label="SIMULATED METRICS" />
          </Flex>
          <Text color="fg.muted" fontSize="sm">
            Server-computed metrics · Last refreshed{' '}
            {formatDateTime(analytics.generatedAt)}
          </Text>
        </Box>

        <Flex gap={2}>
          <Button
            size="sm"
            variant="outline"
            borderColor="border.subtle"
            color="fg.default"
            onClick={() => void refetch()}
          >
            Refresh
          </Button>
          <RouterLink to={`/organiser/events/${analytics.eventId}`}>
            <Button
              size="sm"
              variant="outline"
              borderColor="border.subtle"
              color="fg.default"
            >
              Back to event
            </Button>
          </RouterLink>
        </Flex>
      </Flex>

      {/* Mandatory financial separation note */}
      <SimulatedBanner
        badgeLabel="SIMULATED"
        provider="SIMULATED_SWIGGY"
        message={financials.note}
      />

      {/* 7 KPI Cards */}
      <Box>
        <Text fontSize="xs" fontWeight="semibold" color="fg.muted" mb={3}>
          KEY PERFORMANCE INDICATORS
        </Text>
        <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} gap={4}>
          <KpiCard
            title="Locked-to-order conversion"
            value={
              kpis.lockedToOrderConversion.percent !== null
                ? `${kpis.lockedToOrderConversion.percent.toFixed(1)}%`
                : 'N/A'
            }
            subtitle={`${kpis.lockedToOrderConversion.orderedCount} ordered / ${kpis.lockedToOrderConversion.lockedCount} locked`}
            tooltip={kpis.lockedToOrderConversion.tooltip}
            badge={
              kpis.lockedToOrderConversion.percent === 100
                ? { label: 'Batch placed', tone: 'positive' }
                : undefined
            }
          />

          <KpiCard
            title="Threshold achieved"
            value={kpis.thresholdAchieved.achieved ? 'Yes' : 'No'}
            subtitle={`${kpis.thresholdAchieved.lockedCount} / ${kpis.thresholdAchieved.minThreshold} minimum required`}
            tooltip={kpis.thresholdAchieved.tooltip}
            badge={
              kpis.thresholdAchieved.achieved
                ? { label: 'Reached', tone: 'positive' }
                : { label: 'Below min', tone: 'negative' }
            }
          />

          <KpiCard
            title="Final tier price"
            value={
              kpis.finalTierPrice.pricePerMeal !== null
                ? formatInr(kpis.finalTierPrice.pricePerMeal)
                : '—'
            }
            subtitle={`${kpis.finalTierPrice.tierName} · budget ${formatInr(kpis.finalTierPrice.budgetPerPerson)}`}
            tooltip={kpis.finalTierPrice.tooltip}
            badge={
              kpis.finalTierPrice.isFinal
                ? { label: 'Final', tone: 'positive' }
                : { label: 'Current tier', tone: 'neutral' }
            }
          />

          <KpiCard
            title="On-time handover"
            value={onTimeDisplay}
            subtitle={onTimeSubtitle}
            tooltip={kpis.onTimeHandover.tooltip}
            badge={onTimeBadge}
          />

          <KpiCard
            title="QR handover accuracy"
            value={
              kpis.qrHandoverAccuracy.percent !== null
                ? `${kpis.qrHandoverAccuracy.percent.toFixed(1)}%`
                : 'N/A'
            }
            subtitle={`${kpis.qrHandoverAccuracy.completedScans} completed · ${kpis.qrHandoverAccuracy.duplicateAttempts} duplicate attempts`}
            tooltip={kpis.qrHandoverAccuracy.tooltip}
          />

          <KpiCard
            title="Eligible surplus recovery rate"
            value={
              kpis.surplusRecoveryRate.percent !== null
                ? `${kpis.surplusRecoveryRate.percent.toFixed(1)}%`
                : 'N/A'
            }
            subtitle={`${kpis.surplusRecoveryRate.claimedUnits} claimed / ${kpis.surplusRecoveryRate.eligibleUnits} eligible (${kpis.surplusRecoveryRate.totalSurplusUnits} total surplus)`}
            tooltip={kpis.surplusRecoveryRate.tooltip}
            badge={{ label: 'Simulated', tone: 'simulated' }}
          />

          <KpiCard
            title="Contribution estimate"
            value={formatInr(kpis.contributionEstimate.amount)}
            subtitle={`${kpis.contributionEstimate.ratePercent}% of ${formatInr(kpis.contributionEstimate.grossOrderValue)} GMV (not organiser savings)`}
            tooltip={kpis.contributionEstimate.tooltip}
            badge={{ label: 'Simulated', tone: 'simulated' }}
          />
        </SimpleGrid>
      </Box>

      {/* Conversion Funnel */}
      <Box
        p={6}
        bg="bg.surface"
        border="1px solid"
        borderColor="border.subtle"
        borderRadius="xl"
      >
        <Flex
          justify="space-between"
          align="center"
          mb={4}
          flexWrap="wrap"
          gap={2}
        >
          <Box>
            <Heading size="md" mb={1}>
              Participation Funnel
            </Heading>
            <Text fontSize="sm" color="fg.muted">
              Registered → Selected → Paid → Locked → Collected
            </Text>
          </Box>
          <SimulatedBadge label="SIMULATED PAYMENTS & PICKUP" />
        </Flex>

        {hasFunnelData ? (
          <SimpleGrid columns={{ base: 1, lg: 3 }} gap={6} alignItems="center">
            <Box gridColumn={{ lg: 'span 2' }} height="340px" width="100%">
              <ResponsiveContainer width="100%" height="100%">
                <FunnelChart>
                  <RechartsTooltip content={<FunnelCustomTooltip />} />
                  <Funnel
                    dataKey="count"
                    data={funnel}
                    isAnimationActive
                    stroke={colors.dark.background}
                    strokeWidth={2}
                  >
                    {funnel.map((entry, index) => (
                      <Cell
                        key={entry.stage}
                        fill={
                          FUNNEL_COLORS[index % FUNNEL_COLORS.length] ??
                          colors.brand.orange
                        }
                      />
                    ))}
                    <LabelList
                      position="right"
                      fill={colors.dark.foreground}
                      stroke="none"
                      dataKey="label"
                      fontSize={13}
                    />
                    <LabelList
                      position="center"
                      fill={colors.brand.charcoal}
                      stroke="none"
                      dataKey="count"
                      fontWeight={700}
                      fontSize={14}
                    />
                  </Funnel>
                </FunnelChart>
              </ResponsiveContainer>
            </Box>

            <Stack gap={3}>
              {funnel.map((step, index) => (
                <Flex
                  key={step.stage}
                  justify="space-between"
                  align="center"
                  p={3}
                  bg="bg.elevated"
                  border="1px solid"
                  borderColor="border.subtle"
                  borderRadius="lg"
                >
                  <Flex align="center" gap={2.5}>
                    <Box
                      w="10px"
                      h="10px"
                      borderRadius="full"
                      bg={FUNNEL_COLORS[index % FUNNEL_COLORS.length]}
                      flexShrink={0}
                    />
                    <Box>
                      <Text fontSize="sm" fontWeight="semibold">
                        {step.label}
                      </Text>
                      <Text fontSize="xs" color="fg.muted">
                        {step.percentageOfRegistered.toFixed(1)}% of registered
                      </Text>
                    </Box>
                  </Flex>
                  <Text fontSize="lg" fontWeight="bold">
                    {step.count}
                  </Text>
                </Flex>
              ))}
            </Stack>
          </SimpleGrid>
        ) : (
          <Box
            p={8}
            bg="bg.elevated"
            borderRadius="lg"
            border="1px dashed"
            borderColor="border.subtle"
            textAlign="center"
          >
            <Text fontSize="sm" color="fg.muted">
              No participant activity yet. Once students register, select meals,
              and complete simulated payments, the funnel chart will populate
              here.
            </Text>
          </Box>
        )}
      </Box>

      {/* Separate financial summary */}
      <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>
        <Box
          p={5}
          bg="bg.surface"
          border="1px solid"
          borderColor="border.subtle"
          borderRadius="xl"
        >
          <Flex justify="space-between" align="center" mb={2}>
            <Heading size="sm">Organiser Budget Savings</Heading>
            <Badge
              bg="rgba(56, 189, 248, 0.14)"
              color="status.infoFg"
              border="1px solid"
              borderColor="rgba(56, 189, 248, 0.35)"
              fontSize="2xs"
              px={2}
              py={0.5}
              borderRadius="full"
            >
              ORGANISER SIDE
            </Badge>
          </Flex>
          <Text fontSize="2xl" fontWeight="bold" mb={1}>
            {formatInr(financials.organiserBudgetSavings)}
          </Text>
          <Text fontSize="xs" color="fg.muted">
            {financials.perMealBudgetSaving !== null
              ? `${formatInr(financials.perMealBudgetSaving)} saved per meal × ${financials.mealCountUsed} meals (vs budget per person). Sponsor contribution: ${formatInr(financials.sponsorContribution)}.`
              : 'Computed once meals are locked and priced against the per-person budget.'}
          </Text>
        </Box>

        <Box
          p={5}
          bg="bg.surface"
          border="1px solid"
          borderColor="border.subtle"
          borderRadius="xl"
        >
          <Flex justify="space-between" align="center" mb={2}>
            <Heading size="sm">Platform Contribution Estimate</Heading>
            <SimulatedBadge label="SIMULATED · PLATFORM SIDE" />
          </Flex>
          <Text fontSize="2xl" fontWeight="bold" mb={1}>
            {formatInr(financials.platformContributionEstimate)}
          </Text>
          <Text fontSize="xs" color="fg.muted">
            Illustrative {financials.platformContributionRatePercent}% simulated
            contribution on {formatInr(financials.grossOrderValue)} gross order
            value (collected payments:{' '}
            {formatInr(financials.collectedPaymentsTotal)}). This is separate
            from organiser budget savings and does not represent actual Swiggy
            profit.
          </Text>
        </Box>
      </SimpleGrid>
    </Stack>
  );
}
