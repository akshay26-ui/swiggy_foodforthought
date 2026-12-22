import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  SimpleGrid,
  Spinner,
  Stack,
  Text,
} from '@chakra-ui/react';
import { useState } from 'react';
import {
  useCaptainReconciliationQuery,
  useCloseShiftMutation,
} from '../hooks/useApiQueries';
import { ApiClientError, getApiBaseUrl } from '../lib/api-client';
import { getStoredToken } from '../lib/auth-storage';
import { SimulatedBadge } from './SimulatedBadge';

export interface CaptainReconciliationPanelProps {
  eventId: string;
}

export function CaptainReconciliationPanel({
  eventId,
}: CaptainReconciliationPanelProps) {
  const recQuery = useCaptainReconciliationQuery(eventId);
  const closeShiftMutation = useCloseShiftMutation(eventId);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleExportCsv = async () => {
    setExportError(null);
    setExporting(true);
    try {
      const token = getStoredToken();
      const response = await fetch(
        `${getApiBaseUrl()}/captain/events/${encodeURIComponent(eventId)}/export.csv`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        },
      );
      if (!response.ok) {
        throw new Error(`Export failed with status ${response.status}`);
      }
      const csvBlob = await response.blob();
      const disposition = response.headers.get('content-disposition') ?? '';
      const match = disposition.match(/filename="?([^"]+)"?/i);
      const filename = match?.[1] ?? `event-${eventId}-manifest-pickups.csv`;

      const url = URL.createObjectURL(csvBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setExportError(
        err instanceof Error ? err.message : 'Could not export CSV.',
      );
    } finally {
      setExporting(false);
    }
  };

  if (recQuery.isLoading) {
    return (
      <Box
        mt={6}
        p={5}
        bg="bg.elevated"
        border="1px solid"
        borderColor="border.subtle"
        borderRadius="xl"
      >
        <Spinner size="sm" color="accent.solid" />
      </Box>
    );
  }

  if (recQuery.isError || !recQuery.data) {
    return (
      <Box
        mt={6}
        p={4}
        role="alert"
        bg="rgba(239, 68, 68, 0.1)"
        border="1px solid"
        borderColor="rgba(239, 68, 68, 0.35)"
        borderRadius="xl"
      >
        <Text fontSize="xs" color="red.200">
          Could not load shift reconciliation data.
        </Text>
      </Box>
    );
  }

  const data = recQuery.data;
  const isCompleted = data.batchStatus === 'COMPLETED';
  const closeError =
    closeShiftMutation.error instanceof ApiClientError
      ? closeShiftMutation.error.message
      : closeShiftMutation.error
        ? 'Failed to close shift.'
        : null;

  return (
    <Box
      mt={6}
      p={5}
      bg="bg.elevated"
      border="1px solid"
      borderColor={
        isCompleted
          ? 'rgba(34, 197, 94, 0.45)'
          : data.balanced
            ? 'border.subtle'
            : 'rgba(239, 68, 68, 0.45)'
      }
      borderRadius="xl"
    >
      <Flex
        justify="space-between"
        align="center"
        gap={3}
        mb={4}
        flexWrap="wrap"
      >
        <Flex align="center" gap={2} flexWrap="wrap">
          <Heading size="sm">Shift Reconciliation</Heading>
          <Badge
            bg={
              data.balanced
                ? 'rgba(34, 197, 94, 0.16)'
                : 'rgba(239, 68, 68, 0.16)'
            }
            color={data.balanced ? 'status.successFg' : 'status.dangerFg'}
            fontSize="2xs"
            px={2}
            py={0.5}
            borderRadius="full"
          >
            {data.balanced
              ? 'Balanced (received = collected + unclaimed)'
              : 'Mismatch — cannot close'}
          </Badge>
          <SimulatedBadge label="SIMULATED RECONCILIATION" />
        </Flex>

        <Button
          size="xs"
          variant="outline"
          borderColor="border.subtle"
          color="fg.default"
          loading={exporting}
          onClick={() => void handleExportCsv()}
        >
          Export CSV
        </Button>
      </Flex>

      <SimpleGrid columns={{ base: 2, md: 4 }} gap={3} mb={4}>
        <Box
          p={3}
          bg="bg.surface"
          border="1px solid"
          borderColor="border.subtle"
          borderRadius="lg"
        >
          <Text fontSize="2xs" color="fg.muted">
            RECEIVED (BATCH)
          </Text>
          <Heading size="md" fontVariantNumeric="tabular-nums">
            {data.received}
          </Heading>
        </Box>

        <Box
          p={3}
          bg="bg.surface"
          border="1px solid"
          borderColor="border.subtle"
          borderRadius="lg"
        >
          <Text fontSize="2xs" color="fg.muted">
            HANDED OVER (COLLECTED)
          </Text>
          <Heading
            size="md"
            color="green.300"
            fontVariantNumeric="tabular-nums"
          >
            {data.collected}
          </Heading>
        </Box>

        <Box
          p={3}
          bg="bg.surface"
          border="1px solid"
          borderColor="border.subtle"
          borderRadius="lg"
        >
          <Text fontSize="2xs" color="fg.muted">
            UNCLAIMED
          </Text>
          <Heading
            size="md"
            color="pulse.300"
            fontVariantNumeric="tabular-nums"
          >
            {data.unclaimed}
          </Heading>
        </Box>

        <Box
          p={3}
          bg="bg.surface"
          border="1px solid"
          borderColor={
            data.incidents.length > 0
              ? 'rgba(251, 191, 36, 0.4)'
              : 'border.subtle'
          }
          borderRadius="lg"
        >
          <Text fontSize="2xs" color="fg.muted">
            INCIDENTS
          </Text>
          <Heading
            size="md"
            color={
              data.incidents.length > 0 ? 'status.warningFg' : 'fg.default'
            }
            fontVariantNumeric="tabular-nums"
          >
            {data.incidents.length}
          </Heading>
        </Box>
      </SimpleGrid>

      {data.incidents.length > 0 && (
        <Stack gap={2} mb={4}>
          {data.incidents.map((incident, idx) => (
            <Box
              key={`${incident.code}-${idx}`}
              p={3}
              bg="rgba(251, 191, 36, 0.1)"
              border="1px solid"
              borderColor="rgba(251, 191, 36, 0.35)"
              borderRadius="md"
            >
              <Text fontSize="xs" fontWeight="bold" color="status.warningFg">
                {incident.code} ({incident.count})
              </Text>
              <Text fontSize="xs" color="fg.default" mt={0.5}>
                {incident.message}
              </Text>
            </Box>
          ))}
        </Stack>
      )}

      {exportError && (
        <Text fontSize="xs" color="red.300" mb={3} role="alert">
          {exportError}
        </Text>
      )}

      {closeError && (
        <Text fontSize="xs" color="red.300" mb={3} role="alert">
          {closeError}
        </Text>
      )}

      {isCompleted ? (
        <Box
          p={3.5}
          bg="rgba(34, 197, 94, 0.14)"
          border="1px solid"
          borderColor="rgba(34, 197, 94, 0.4)"
          borderRadius="lg"
        >
          <Text fontSize="sm" fontWeight="bold" color="green.200">
            Shift closed — batch COMPLETED
          </Text>
          <Text fontSize="xs" color="fg.muted" mt={0.5}>
            {data.closedByCaptainId
              ? `Closed by Captain ID: ${data.closedByCaptainId}`
              : 'Shift closed.'}
            {data.closedAt
              ? ` · ${new Date(data.closedAt).toLocaleString()}`
              : ''}
          </Text>
        </Box>
      ) : (
        <Flex align="center" gap={3} flexWrap="wrap">
          <Button
            size="sm"
            bg="accent.solid"
            color="fg.onBrand"
            _hover={{ bg: 'accent.hover' }}
            disabled={!data.canCloseShift}
            loading={closeShiftMutation.isPending}
            onClick={() => closeShiftMutation.mutate()}
          >
            Close shift
          </Button>
          {!data.canCloseShift && (
            <Text fontSize="xs" color="fg.muted">
              {data.batchStatus !== 'RECEIVED'
                ? 'Batch must be marked RECEIVED before closing shift.'
                : `Resolve count mismatch: received (${data.received}) must equal collected (${data.collected}) + unclaimed (${data.unclaimed}).`}
            </Text>
          )}
        </Flex>
      )}
    </Box>
  );
}
