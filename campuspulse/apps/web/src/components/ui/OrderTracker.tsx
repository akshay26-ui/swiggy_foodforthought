import { Box, Flex, Text } from '@chakra-ui/react';
import { Bike, Check } from 'lucide-react';
import { SimulatedBadge } from './SimulatedBadge';
import './OrderTracker.css';

export type OrderTrackStage =
  'PLACED' | 'IN_TRANSIT' | 'DELIVERED_TO_CAMPUS' | 'RECEIVED';

const STAGES: ReadonlyArray<{ key: OrderTrackStage; label: string }> = [
  { key: 'PLACED', label: 'Placed' },
  { key: 'IN_TRANSIT', label: 'In Transit' },
  { key: 'DELIVERED_TO_CAMPUS', label: 'Delivered to Campus' },
  { key: 'RECEIVED', label: 'Received' },
];

export interface OrderTrackerProps {
  status: OrderTrackStage;
}

/**
 * Signature horizontal delivery tracker with an orange bike icon moving
 * smoothly across stages (600ms ease-out). Automatically snaps instantly
 * when prefers-reduced-motion is enabled.
 */
export function OrderTracker({ status }: OrderTrackerProps) {
  const activeIndex = Math.max(
    0,
    STAGES.findIndex((s) => s.key === status),
  );
  const pct = (activeIndex / (STAGES.length - 1)) * 100;

  return (
    <Box
      p={4}
      bg="bg.card"
      border="1px solid"
      borderColor="border.subtle"
      borderRadius="md"
      boxShadow="soft"
    >
      <Flex
        justify="space-between"
        align="center"
        gap={2}
        mb={5}
        flexWrap="wrap"
      >
        <Text fontSize="sm" fontWeight="700" color="fg.default">
          Simulated delivery tracking
        </Text>
        <SimulatedBadge label="SIMULATED" />
      </Flex>

      {/* Horizontal Track */}
      <Box position="relative" mx={4} mb={6} h="28px">
        {/* Track background */}
        <Box
          position="absolute"
          top="50%"
          left={0}
          right={0}
          h="4px"
          transform="translateY(-50%)"
          bg="border.subtle"
          borderRadius="full"
        />

        {/* Track progress fill */}
        <Box
          className="cp-order-track-fill"
          position="absolute"
          top="50%"
          left={0}
          h="4px"
          transform="translateY(-50%)"
          bg="accent.solid"
          borderRadius="full"
          style={{ width: `${pct}%` }}
        />

        {/* Stage dots */}
        {STAGES.map((stage, idx) => {
          const leftPct = (idx / (STAGES.length - 1)) * 100;
          const completed = idx < activeIndex;
          const isCurrent = idx === activeIndex;
          return (
            <Flex
              key={stage.key}
              position="absolute"
              top="50%"
              transform="translate(-50%, -50%)"
              style={{ left: `${leftPct}%` }}
              w="18px"
              h="18px"
              borderRadius="full"
              bg={completed ? 'accent.solid' : 'bg.card'}
              border="2px solid"
              borderColor={
                completed || isCurrent ? 'accent.solid' : 'border.subtle'
              }
              color="fg.onBrand"
              align="center"
              justify="center"
              aria-hidden="true"
            >
              {completed && <Check size={10} strokeWidth={3} />}
            </Flex>
          );
        })}

        {/* Animated orange bike icon */}
        <Flex
          className="cp-order-track-bike"
          style={{ left: `${pct}%` }}
          w="34px"
          h="34px"
          borderRadius="full"
          bg="accent.solid"
          color="fg.onBrand"
          border="2px solid"
          borderColor="bg.card"
          align="center"
          justify="center"
          boxShadow="soft"
          aria-label={`Order status: ${STAGES[activeIndex]?.label ?? status}`}
          role="img"
        >
          <Bike size={18} strokeWidth={2.25} aria-hidden="true" />
        </Flex>
      </Box>

      {/* Stage labels */}
      <Flex justify="space-between" gap={2}>
        {STAGES.map((stage, idx) => {
          const isActive = idx === activeIndex;
          const completed = idx < activeIndex;
          return (
            <Text
              key={stage.key}
              fontSize="2xs"
              fontWeight={isActive ? '700' : completed ? '600' : '500'}
              color={isActive || completed ? 'fg.default' : 'fg.muted'}
              textAlign={
                idx === 0
                  ? 'left'
                  : idx === STAGES.length - 1
                    ? 'right'
                    : 'center'
              }
              flex="1"
              aria-current={isActive ? 'step' : undefined}
            >
              {stage.label}
            </Text>
          );
        })}
      </Flex>
    </Box>
  );
}
