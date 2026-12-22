import type { EventStatus } from '@campuspulse/shared';
import { Box, Flex, Text } from '@chakra-ui/react';

const HAPPY_PATH_STEPS: readonly EventStatus[] = [
  'DRAFT',
  'OPEN',
  'NEGOTIATING',
  'LOCKING',
  'THRESHOLD_REACHED',
  'ORDER_PLACED',
  'IN_TRANSIT',
  'RECEIVED',
  'DISTRIBUTING',
  'COMPLETED',
];

function formatLabel(status: EventStatus): string {
  return status
    .toLowerCase()
    .split('_')
    .map((part) => `${part[0]?.toUpperCase() ?? ''}${part.slice(1)}`)
    .join(' ');
}

export function EventStatusTimeline({ status }: { status: EventStatus }) {
  const isTerminalOffRamp =
    status === 'CANCELLED' || status === 'CLOSED_BELOW_THRESHOLD';
  const currentIndex = HAPPY_PATH_STEPS.indexOf(status);

  return (
    <Box
      p={5}
      bg="bg.surface"
      border="1px solid"
      borderColor="border.subtle"
      borderRadius="xl"
    >
      <Text fontSize="xs" fontWeight="semibold" color="fg.muted" mb={4}>
        EVENT STATUS TIMELINE
      </Text>

      {isTerminalOffRamp && (
        <Box
          mb={4}
          p={3}
          borderRadius="lg"
          bg="rgba(239, 68, 68, 0.12)"
          border="1px solid"
          borderColor="rgba(239, 68, 68, 0.35)"
        >
          <Text fontSize="sm" fontWeight="semibold" color="red.200">
            {status === 'CANCELLED'
              ? 'Event cancelled'
              : 'Closed below minimum threshold'}
          </Text>
          <Text fontSize="xs" color="red.200" opacity={0.9}>
            {status === 'CANCELLED'
              ? 'This event was cancelled before an order was placed.'
              : 'The selection deadline passed before the minimum participant threshold was reached.'}
          </Text>
        </Box>
      )}

      <Flex gap={3} overflowX="auto" pb={2}>
        {HAPPY_PATH_STEPS.map((step, index) => {
          const isCompleted = !isTerminalOffRamp && index < currentIndex;
          const isCurrent = !isTerminalOffRamp && index === currentIndex;

          const dotBg = isCompleted
            ? 'green.400'
            : isCurrent
              ? 'accent.solid'
              : 'night.700';
          const textColor = isCurrent
            ? 'pulse.300'
            : isCompleted
              ? 'fg.default'
              : 'fg.muted';

          return (
            <Box
              key={step}
              minW="104px"
              flex="1"
              aria-current={isCurrent ? 'step' : undefined}
            >
              <Flex align="center" mb={2}>
                <Flex
                  align="center"
                  justify="center"
                  w={5}
                  h={5}
                  borderRadius="full"
                  bg={dotBg}
                  color={isCompleted || isCurrent ? 'fg.onBrand' : 'fg.muted'}
                  fontSize="10px"
                  fontWeight="bold"
                  flexShrink={0}
                  aria-hidden="true"
                  boxShadow={
                    isCurrent ? '0 0 0 3px rgba(249, 115, 22, 0.35)' : undefined
                  }
                >
                  {isCompleted ? '✓' : isCurrent ? '●' : '○'}
                </Flex>
                {index < HAPPY_PATH_STEPS.length - 1 && (
                  <Box
                    flex="1"
                    h="2px"
                    bg={isCompleted ? 'green.500' : 'border.subtle'}
                    ml={1}
                  />
                )}
              </Flex>
              <Text
                fontSize="2xs"
                fontWeight={isCurrent ? 'bold' : 'medium'}
                color={textColor}
                lineHeight="short"
              >
                {formatLabel(step)}
                {isCurrent ? ' (current)' : isCompleted ? ' (done)' : ''}
              </Text>
            </Box>
          );
        })}
      </Flex>
    </Box>
  );
}
