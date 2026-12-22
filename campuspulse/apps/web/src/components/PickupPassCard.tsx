import type { PickupPassStatus } from '@campuspulse/shared';
import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  Spinner,
  Stack,
  Text,
} from '@chakra-ui/react';
import {
  useMyPassQuery,
  useRegeneratePassMutation,
} from '../hooks/useApiQueries';
import { ApiClientError } from '../lib/api-client';
import { SimulatedBadge } from './SimulatedBadge';

export interface PickupPassCardProps {
  eventId: string;
  eventName: string;
  mealName: string;
  pickupWindow: string;
}

const PASS_STATUS_STYLES: Readonly<
  Record<PickupPassStatus, { bg: string; color: string }>
> = {
  ACTIVE: { bg: 'status.successBg', color: 'status.successFg' },
  USED: { bg: 'status.neutralBg', color: 'status.neutralFg' },
  REVOKED: { bg: 'status.dangerBg', color: 'status.dangerFg' },
};

export function PickupPassCard({
  eventId,
  eventName,
  mealName,
  pickupWindow,
}: PickupPassCardProps) {
  const passQuery = useMyPassQuery(eventId, true);
  const regenerateMutation = useRegeneratePassMutation(eventId);

  if (passQuery.isLoading) {
    return (
      <Box
        p={5}
        bg="bg.surface"
        border="1px solid"
        borderColor="border.subtle"
        borderRadius="xl"
        textAlign="center"
      >
        <Spinner color="accent.solid" size="sm" />
        <Text fontSize="xs" color="fg.muted" mt={2}>
          Loading your pickup pass…
        </Text>
      </Box>
    );
  }

  if (passQuery.isError || !passQuery.data) {
    const message =
      passQuery.error instanceof ApiClientError
        ? passQuery.error.message
        : 'Your pickup pass is being prepared.';
    return (
      <Box
        p={5}
        bg="rgba(251, 191, 36, 0.1)"
        border="1px solid"
        borderColor="rgba(251, 191, 36, 0.35)"
        borderRadius="xl"
      >
        <Flex align="center" gap={2} mb={1}>
          <Heading size="sm" color="status.warningFg">
            Pickup pass pending
          </Heading>
          <SimulatedBadge label="SIMULATED PICKUP" />
        </Flex>
        <Text fontSize="xs" color="fg.muted">
          {message}
        </Text>
      </Box>
    );
  }

  const data = passQuery.data;
  const status = data.pass.status;
  const badgeStyle = PASS_STATUS_STYLES[status];

  const regenError =
    regenerateMutation.error instanceof ApiClientError
      ? regenerateMutation.error.message
      : regenerateMutation.error
        ? 'Could not regenerate pass.'
        : null;

  return (
    <Box
      p={5}
      bg="bg.surface"
      border="1px solid"
      borderColor={
        status === 'ACTIVE' ? 'rgba(34, 197, 94, 0.45)' : 'border.subtle'
      }
      borderRadius="xl"
    >
      <Flex justify="space-between" align="center" gap={2} mb={3} wrap="wrap">
        <SimulatedBadge label="SIMULATED PICKUP" />
        <Badge
          bg={badgeStyle.bg}
          color={badgeStyle.color}
          fontSize="xs"
          px={2.5}
          py={0.5}
          borderRadius="full"
        >
          {status}
        </Badge>
      </Flex>

      <Heading size="md" mb={1}>
        {data.eventName ?? eventName}
      </Heading>

      <Stack gap={1} fontSize="sm" color="fg.muted" mb={4}>
        <Flex justify="space-between" gap={2}>
          <Text>Meal</Text>
          <Text color="fg.default" fontWeight="medium">
            {data.mealName ?? mealName}
          </Text>
        </Flex>
        <Flex justify="space-between" gap={2}>
          <Text>Pickup window</Text>
          <Text color="fg.default" fontWeight="medium">
            {pickupWindow}
          </Text>
        </Flex>
      </Stack>

      {/* High-contrast white quiet zone so camera scanners read reliably in dark mode */}
      <Flex
        justify="center"
        align="center"
        p={4}
        mb={4}
        bg="white"
        borderRadius="lg"
        position="relative"
        opacity={status === 'USED' ? 0.5 : 1}
      >
        <img
          src={data.qrDataUrl}
          alt={`Pickup pass QR code for ${data.eventName ?? eventName}`}
          width={220}
          height={220}
          style={{ display: 'block', borderRadius: '4px' }}
        />
        {status === 'USED' && (
          <Badge
            position="absolute"
            bg="rgba(15, 23, 42, 0.9)"
            color="white"
            fontSize="sm"
            px={3}
            py={1}
            borderRadius="md"
          >
            ALREADY COLLECTED
          </Badge>
        )}
      </Flex>

      <Text fontSize="sm" fontWeight="medium" color="fg.default" mb={2}>
        Show this QR to your Campus Captain at the pickup counter.
      </Text>

      <Text fontSize="xs" color="sim.fg" mb={status === 'ACTIVE' ? 4 : 0}>
        Simulated pickup. The meal delivery itself is simulated in this demo.
      </Text>

      {regenError && (
        <Text fontSize="xs" color="red.300" mb={2} role="alert">
          {regenError}
        </Text>
      )}

      {status === 'ACTIVE' && (
        <Button
          size="xs"
          variant="outline"
          borderColor="border.subtle"
          color="fg.muted"
          width="full"
          loading={regenerateMutation.isPending}
          onClick={() => regenerateMutation.mutate()}
        >
          Regenerate pass (revokes old QR)
        </Button>
      )}
    </Box>
  );
}
