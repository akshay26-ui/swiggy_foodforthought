import { Badge, Box, Flex, Spinner, Text } from '@chakra-ui/react';
import { useEffect, useId, useRef, useState } from 'react';
import { useLiveProgress } from '../hooks/useLiveProgress';
import { PriceTierBadge } from './ui';
import './LiveCounter.css';

export interface LiveCounterProps {
  eventId: string;
  shareToken?: string | null;
  initialLocked?: number;
  initialTarget?: number;
  minThreshold?: number;
  compact?: boolean;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function LiveCounter({
  eventId,
  shareToken,
  initialLocked = 0,
  initialTarget = 150,
  minThreshold,
  compact = false,
}: LiveCounterProps) {
  const labelId = useId();
  const { progress, connectionState, isPollingFallback, pulseCount } =
    useLiveProgress({
      eventId,
      shareToken,
    });

  const locked = progress?.locked ?? initialLocked;
  const target = progress?.target ?? initialTarget;
  const tier = progress?.tier ?? null;
  const pricePerMeal = progress?.pricePerMeal ?? null;
  const nextTierAt = progress?.nextTierAt ?? null;
  const nextTierPrice = progress?.nextTierPrice ?? null;

  // 400ms count-up animation when locked increases (instant under reduced motion)
  const [displayedLocked, setDisplayedLocked] = useState<number>(locked);
  const previousLockedRef = useRef<number>(locked);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const start = previousLockedRef.current;
    previousLockedRef.current = locked;

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (locked <= start || prefersReducedMotion()) {
      setDisplayedLocked(locked);
      return;
    }

    const durationMs = 400;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // ease-out cubic
      const eased = 1 - (1 - t) ** 3;
      const value = Math.round(start + (locked - start) * eased);
      setDisplayedLocked(value);
      if (t < 1) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [locked]);

  // Brief scale pulse (1.0 -> 1.04 -> 1.0) on PriceTierBadge when tier changes
  const prevTierRef = useRef<string | null>(tier);
  const [tierPulseKey, setTierPulseKey] = useState(0);

  useEffect(() => {
    if (tier !== null && prevTierRef.current !== null && tier !== prevTierRef.current) {
      setTierPulseKey((k) => k + 1);
    }
    prevTierRef.current = tier;
  }, [tier]);

  const safeTarget = target > 0 ? target : 1;
  const clampedValue = Math.min(locked, safeTarget);
  const remaining = nextTierAt !== null ? Math.max(0, nextTierAt - locked) : 0;
  const thresholdMet = minThreshold !== undefined && locked >= minThreshold;
  const isTopTier = progress !== undefined && nextTierAt === null;

  const captionText = locked === 1 ? '1 meal locked' : `${locked} meals locked`;

  const nextTierMessage =
    nextTierAt !== null && nextTierPrice !== null && remaining > 0
      ? `${remaining} more ${remaining === 1 ? 'participant' : 'participants'} — reach ${nextTierAt} to unlock ₹${nextTierPrice} per meal.`
      : isTopTier
        ? `Top tier unlocked — ₹${pricePerMeal} per meal!`
        : null;

  return (
    <Box
      p={compact ? 4 : 5}
      bg={compact ? 'bg.elevated' : 'bg.card'}
      border="1px solid"
      borderColor={
        isPollingFallback
          ? 'status.warningBorder'
          : thresholdMet || isTopTier
            ? 'status.successBorder'
            : 'border.subtle'
      }
      borderRadius="md"
      boxShadow="soft"
    >
      {/* Top row: PriceTierBadge + live/reconnecting status */}
      <Flex
        justify="space-between"
        align="center"
        gap={2}
        mb={compact ? 2.5 : 3}
        flexWrap="wrap"
      >
        <Flex align="center" gap={2} flexWrap="wrap">
          {tier && pricePerMeal !== null ? (
            <span
              key={tierPulseKey}
              className={tierPulseKey > 0 ? 'cp-tier-badge-pulse' : undefined}
            >
              <PriceTierBadge
                tierName={tier}
                pricePerMeal={pricePerMeal}
                lockedCount={locked}
              />
            </span>
          ) : (
            <Badge
              bg="bg.elevated"
              color="fg.muted"
              fontSize="2xs"
              px={2.5}
              py={1}
              borderRadius="full"
            >
              Loading tier…
            </Badge>
          )}
        </Flex>

        {isPollingFallback ? (
          <Badge
            bg="status.warningBg"
            color="status.warningFg"
            border="1px solid"
            borderColor="status.warningBorder"
            fontSize="2xs"
            px={2}
            py={0.5}
            borderRadius="full"
            display="inline-flex"
            alignItems="center"
            gap={1.5}
            title="Live socket disconnected — polling every 10s"
          >
            <Spinner size="xs" color="status.warningFg" />
            Reconnecting
          </Badge>
        ) : connectionState === 'connected' ? (
          <Badge
            bg="status.successBg"
            color="status.successFg"
            border="1px solid"
            borderColor="status.successBorder"
            fontSize="2xs"
            px={2}
            py={0.5}
            borderRadius="full"
            display="inline-flex"
            alignItems="center"
            gap={1.5}
          >
            <Box
              as="span"
              w="6px"
              h="6px"
              borderRadius="full"
              bg="status.success"
              display="inline-block"
            />
            Live
          </Badge>
        ) : null}
      </Flex>

      {/* Large "94 / 150" bold display */}
      <Flex
        justify="space-between"
        align="baseline"
        gap={3}
        mb={compact ? 2 : 3}
        flexWrap="wrap"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        <Text
          id={labelId}
          fontSize={compact ? '2xl' : { base: '4xl', lg: '5xl' }}
          fontWeight="800"
          lineHeight="1"
          letterSpacing="-0.02em"
          fontVariantNumeric="tabular-nums"
          color="fg.default"
        >
          <span
            key={pulseCount}
            className={pulseCount > 0 ? 'cp-live-count-pop' : undefined}
          >
            {displayedLocked}
          </span>
          <Box as="span" color="fg.muted" fontWeight="700" fontSize="0.65em">
            {' '}
            / {target}
          </Box>
        </Text>

        <Text fontSize={compact ? 'xs' : 'sm'} color="fg.muted" fontWeight="500">
          {captionText}
        </Text>
      </Flex>

      {/* Orange progress bar on border.subtle track */}
      <progress
        className={`cp-live-progress${compact ? ' cp-live-progress--compact' : ''}${
          thresholdMet || isTopTier ? ' cp-live-progress--unlocked' : ''
        }`}
        value={clampedValue}
        max={safeTarget}
        aria-labelledby={labelId}
      />

      {/* Next tier unlock message */}
      {nextTierMessage && (
        <Text
          fontSize={compact ? 'xs' : 'sm'}
          color={isTopTier ? 'status.successFg' : 'fg.link'}
          fontWeight="600"
          mt={compact ? 2 : 3}
        >
          {nextTierMessage}
        </Text>
      )}
    </Box>
  );
}
