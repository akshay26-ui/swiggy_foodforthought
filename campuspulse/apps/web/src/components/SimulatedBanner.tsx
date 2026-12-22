import { Box, Button, Flex, Text } from '@chakra-ui/react';
import { SimulatedBadge } from './SimulatedBadge';

export interface SimulatedBannerProps {
  message: string;
  provider?: string;
  badgeLabel?: string;
  onOpenDemoGuide?: () => void;
}

/**
 * Reusable banner displayed on any screen touching simulated integrations.
 */
export function SimulatedBanner({
  message,
  provider,
  badgeLabel = 'SIMULATED',
  onOpenDemoGuide,
}: SimulatedBannerProps) {
  return (
    <Box
      role="status"
      p={3}
      bg="banner.demoBg"
      border="1px solid"
      borderColor="banner.demoBorder"
      borderRadius="md"
    >
      <Flex align="center" justify="space-between" gap={3} flexWrap="wrap">
        <Flex align="center" gap={2.5} flexWrap="wrap">
          <SimulatedBadge label={badgeLabel} />
          <Text fontSize="sm" color="fg.default">
            {message}
          </Text>
          {provider && (
            <Text fontSize="xs" fontFamily="mono" color="fg.muted">
              {provider}
            </Text>
          )}
        </Flex>
        {onOpenDemoGuide && (
          <Button
            size="xs"
            variant="outline"
            borderColor="accent.solid"
            color="fg.default"
            onClick={onOpenDemoGuide}
          >
            How this demo works
          </Button>
        )}
      </Flex>
    </Box>
  );
}
