import type { CaptainAssignedEvent } from '@campuspulse/shared';
import {
  Badge,
  Box,
  Button,
  Checkbox,
  Field,
  Flex,
  Grid,
  Heading,
  Input,
  SimpleGrid,
  Skeleton,
  SkeletonText,
  Stack,
  Table,
  Text,
  Textarea,
} from '@chakra-ui/react';
import { ClipboardList } from 'lucide-react';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { CaptainReconciliationPanel } from '../components/CaptainReconciliationPanel';
import { EventStatusBadge } from '../components/EventStatusBadge';
import { SimulatedBanner } from '../components/SimulatedBanner';
import {
  OrderTracker,
  SimulatedBadge,
  type OrderTrackStage,
} from '../components/ui';
import {
  useCaptainEventDetailQuery,
  useCaptainEventsQuery,
  useMarkBatchReceivedMutation,
} from '../hooks/useApiQueries';
import { ApiClientError } from '../lib/api-client';

function formatEventDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function CaptainEventDetailPanel({ eventId }: { eventId: string }) {
  const detailQuery = useCaptainEventDetailQuery(eventId);
  const receiveMutation = useMarkBatchReceivedMutation(eventId);

  const [checkedPackIds, setCheckedPackIds] = useState<string[]>([]);
  const [shortfallCount, setShortfallCount] = useState<string>('0');
  const [shortfallNotes, setShortfallNotes] = useState<string>('');

  if (detailQuery.isLoading) {
    return (
      <Box
        p={6}
        bg="bg.surface"
        border="1px solid"
        borderColor="border.subtle"
        borderRadius="xl"
      >
        <Skeleton height="28px" width="50%" mb={4} />
        <SkeletonText noOfLines={5} gap={3} />
      </Box>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    const message =
      detailQuery.error instanceof ApiClientError
        ? detailQuery.error.message
        : 'Could not load event manifest.';
    return (
      <Box
        role="alert"
        p={6}
        bg="rgba(239, 68, 68, 0.1)"
        border="1px solid"
        borderColor="rgba(239, 68, 68, 0.35)"
        borderRadius="xl"
      >
        <Text color="red.200" fontSize="sm">
          {message}
        </Text>
      </Box>
    );
  }

  const {
    event,
    manifest,
    sealedPacks,
    receivedByCaptainId,
    receivedAt,
    shortfallCount: savedShortfallCount,
    shortfallNotes: savedShortfallNotes,
  } = detailQuery.data;

  const isAlreadyReceived =
    event.batchStatus === 'RECEIVED' ||
    event.batchStatus === 'COMPLETED' ||
    event.eventStatus === 'RECEIVED' ||
    event.eventStatus === 'DISTRIBUTING' ||
    event.eventStatus === 'COMPLETED';

  const canAttemptReceive =
    !isAlreadyReceived &&
    event.batchId !== null &&
    event.eventStatus === 'IN_TRANSIT' &&
    event.batchStatus === 'IN_TRANSIT';

  const allPackIds = sealedPacks.map((p) => p.id);
  const allPacksChecked =
    allPackIds.length > 0
      ? allPackIds.every((id) => checkedPackIds.includes(id))
      : checkedPackIds.length === 0;

  const parsedShortfall = Math.max(0, parseInt(shortfallCount, 10) || 0);
  const hasShortfall = parsedShortfall > 0 && shortfallNotes.trim().length > 0;
  const canSubmit = canAttemptReceive && (allPacksChecked || hasShortfall);

  const togglePack = (packId: string, checked: boolean) => {
    setCheckedPackIds((prev) =>
      checked
        ? prev.includes(packId)
          ? prev
          : [...prev, packId]
        : prev.filter((id) => id !== packId),
    );
  };

  const handleConfirmAll = () => {
    setCheckedPackIds(allPacksChecked ? [] : allPackIds);
  };

  const handleMarkReceived = () => {
    receiveMutation.reset();
    receiveMutation.mutate({
      confirmedPackIds: checkedPackIds,
      allPacksConfirmed: allPacksChecked,
      shortfallCount: allPacksChecked ? 0 : parsedShortfall,
      shortfallNotes: allPacksChecked ? undefined : shortfallNotes.trim(),
    });
  };

  const receiveError =
    receiveMutation.error instanceof ApiClientError
      ? receiveMutation.error.message
      : receiveMutation.error
        ? 'Failed to mark batch as received.'
        : null;

  return (
    <Box
      p={6}
      bg="bg.surface"
      border="1px solid"
      borderColor="border.subtle"
      borderRadius="xl"
    >
      <Flex
        justify="space-between"
        align="start"
        gap={3}
        mb={5}
        flexWrap="wrap"
      >
        <Box>
          <Flex align="center" gap={2} mb={1} flexWrap="wrap">
            <Heading size="lg">{event.name}</Heading>
            <EventStatusBadge status={event.eventStatus} />
            {event.batchStatus && (
              <Badge
                bg="bg.elevated"
                color="fg.default"
                fontSize="2xs"
                px={2}
                py={0.5}
                borderRadius="full"
              >
                Batch: {event.batchStatus}
              </Badge>
            )}
            <SimulatedBadge label="SIMULATED BATCH" />
          </Flex>
          <Text fontSize="sm" color="fg.muted">
            {event.venue} · {formatEventDate(event.eventDate)} · Delivery{' '}
            {event.deliveryTime}
            {event.batchKey ? ` · ${event.batchKey}` : ''}
          </Text>
        </Box>

        <RouterLink to="/captain/scan">
          <Button
            minH="48px"
            px={5}
            variant="outline"
            borderColor="border.subtle"
            color="fg.default"
          >
            Open QR Scanner
          </Button>
        </RouterLink>
      </Flex>

      <Box mb={5}>
        <SimulatedBanner
          provider="SIMULATED_SWIGGY"
          message="Batch order confirmation and delivery status progression are simulated. Receiving checks and shift reconciliation run against the real database."
        />
      </Box>

      {/* Signature animated delivery tracker (respects prefers-reduced-motion) */}
      {(event.batchStatus === 'PLACED' ||
        event.batchStatus === 'IN_TRANSIT' ||
        event.batchStatus === 'RECEIVED' ||
        event.batchStatus === 'COMPLETED' ||
        event.eventStatus === 'ORDER_PLACED' ||
        event.eventStatus === 'IN_TRANSIT' ||
        event.eventStatus === 'RECEIVED' ||
        event.eventStatus === 'DISTRIBUTING' ||
        event.eventStatus === 'COMPLETED') && (
        <Box mb={5}>
          <OrderTracker
            status={
              (isAlreadyReceived
                ? 'RECEIVED'
                : event.batchStatus === 'IN_TRANSIT' ||
                    event.eventStatus === 'IN_TRANSIT'
                  ? 'IN_TRANSIT'
                  : 'PLACED') as OrderTrackStage
            }
          />
        </Box>
      )}

      {/* Batch Manifest Table with large numerals */}
      <Box mb={6}>
        <Heading as="h2" size="sm" mb={3}>
          Batch Manifest
        </Heading>

        <SimpleGrid columns={{ base: 3 }} gap={3} mb={4}>
          <Box
            p={4}
            bg="bg.elevated"
            border="1px solid"
            borderColor="border.subtle"
            borderRadius="md"
          >
            <Text fontSize="xs" color="fg.muted" fontWeight="600">
              Total locked
            </Text>
            <Text
              fontSize={{ base: '2xl', lg: '4xl' }}
              fontWeight="800"
              lineHeight="1.1"
              fontVariantNumeric="tabular-nums"
              color="fg.default"
            >
              {manifest.totalLocked}
            </Text>
          </Box>
          <Box
            p={4}
            bg="status.successBg"
            border="1px solid"
            borderColor="status.successBorder"
            borderRadius="md"
          >
            <Text fontSize="xs" color="status.successFg" fontWeight="600">
              Collected
            </Text>
            <Text
              fontSize={{ base: '2xl', lg: '4xl' }}
              fontWeight="800"
              lineHeight="1.1"
              fontVariantNumeric="tabular-nums"
              color="status.successFg"
            >
              {manifest.totalCollected}
            </Text>
          </Box>
          <Box
            p={4}
            bg="bg.elevated"
            border="1px solid"
            borderColor="border.subtle"
            borderRadius="md"
          >
            <Text fontSize="xs" color="fg.muted" fontWeight="600">
              Remaining
            </Text>
            <Text
              fontSize={{ base: '2xl', lg: '4xl' }}
              fontWeight="800"
              lineHeight="1.1"
              fontVariantNumeric="tabular-nums"
              color="fg.default"
            >
              {manifest.totalRemaining}
            </Text>
          </Box>
        </SimpleGrid>

        {manifest.items.length === 0 ? (
          <Box
            p={5}
            bg="bg.elevated"
            borderRadius="lg"
            border="1px dashed"
            borderColor="border.subtle"
          >
            <Text fontSize="sm" color="fg.muted">
              No locked meal selections yet for this event.
            </Text>
          </Box>
        ) : (
          <Box
            overflowX="auto"
            border="1px solid"
            borderColor="border.subtle"
            borderRadius="lg"
          >
            <Table.Root size="sm">
              <Table.Header bg="bg.elevated">
                <Table.Row>
                  <Table.ColumnHeader color="fg.muted">
                    Meal name
                  </Table.ColumnHeader>
                  <Table.ColumnHeader color="fg.muted">Type</Table.ColumnHeader>
                  <Table.ColumnHeader color="fg.muted" textAlign="end">
                    Quantity
                  </Table.ColumnHeader>
                  <Table.ColumnHeader color="fg.muted" textAlign="end">
                    Collected
                  </Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {manifest.items.map((item) => (
                  <Table.Row key={item.mealId}>
                    <Table.Cell fontWeight="medium">{item.mealName}</Table.Cell>
                    <Table.Cell>
                      <Badge
                        bg={
                          item.isVeg
                            ? 'rgba(34, 197, 94, 0.14)'
                            : 'rgba(239, 68, 68, 0.14)'
                        }
                        color={
                          item.isVeg ? 'status.successFg' : 'status.dangerFg'
                        }
                        fontSize="2xs"
                      >
                        {item.isVeg ? 'VEG' : 'NON-VEG'}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell textAlign="end" fontWeight="semibold">
                      {item.orderedCount}
                    </Table.Cell>
                    <Table.Cell textAlign="end" color="fg.muted">
                      {item.collectedCount}
                    </Table.Cell>
                  </Table.Row>
                ))}
                <Table.Row bg="bg.elevated">
                  <Table.Cell fontWeight="bold">Total</Table.Cell>
                  <Table.Cell />
                  <Table.Cell textAlign="end" fontWeight="bold">
                    {manifest.totalLocked}
                  </Table.Cell>
                  <Table.Cell textAlign="end" fontWeight="bold">
                    {manifest.totalCollected}
                  </Table.Cell>
                </Table.Row>
              </Table.Body>
            </Table.Root>
          </Box>
        )}
      </Box>

      {/* Received Banner */}
      {isAlreadyReceived && (
        <Box
          p={4}
          bg="rgba(34, 197, 94, 0.12)"
          border="1px solid"
          borderColor="rgba(34, 197, 94, 0.4)"
          borderRadius="lg"
        >
          <Text fontWeight="bold" color="green.200" fontSize="sm">
            Batch marked RECEIVED
          </Text>
          <Text fontSize="xs" color="fg.muted" mt={1}>
            {receivedByCaptainId
              ? `Recorded by Captain ID: ${receivedByCaptainId}`
              : 'Receipt confirmed.'}
            {receivedAt ? ` · ${new Date(receivedAt).toLocaleString()}` : ''}
          </Text>
          {savedShortfallCount > 0 && (
            <Text fontSize="xs" color="status.warningFg" mt={1}>
              Shortfall recorded: {savedShortfallCount} pack(s) —{' '}
              {savedShortfallNotes}
            </Text>
          )}
        </Box>
      )}

      {/* Sealed Packs Checklist & Mark Batch Received */}
      {!isAlreadyReceived && (
        <Box>
          <Flex justify="space-between" align="center" mb={3}>
            <Box>
              <Heading size="sm">Sealed Packs Checklist</Heading>
              <Text fontSize="xs" color="fg.muted">
                Confirm every sealed meal pack count or record a shortfall.
              </Text>
            </Box>
            {sealedPacks.length > 0 && (
              <Button
                size="xs"
                variant="outline"
                borderColor="border.subtle"
                color="fg.default"
                onClick={handleConfirmAll}
              >
                {allPacksChecked ? 'Uncheck all' : 'Confirm all'}
              </Button>
            )}
          </Flex>

          {sealedPacks.length > 0 && (
            <Stack gap={2} mb={5}>
              {sealedPacks.map((pack) => {
                const isChecked = checkedPackIds.includes(pack.id);
                return (
                  <Box
                    key={pack.id}
                    p={3}
                    bg="bg.elevated"
                    border="1px solid"
                    borderColor={isChecked ? 'green.500' : 'border.subtle'}
                    borderRadius="lg"
                  >
                    <Checkbox.Root
                      checked={isChecked}
                      onCheckedChange={(details) =>
                        togglePack(pack.id, Boolean(details.checked))
                      }
                    >
                      <Checkbox.HiddenInput />
                      <Checkbox.Control />
                      <Checkbox.Label>
                        <Text fontSize="sm" fontWeight="medium">
                          {pack.mealName} — {pack.quantity} sealed pack(s)
                        </Text>
                      </Checkbox.Label>
                    </Checkbox.Root>
                  </Box>
                );
              })}
            </Stack>
          )}

          {!allPacksChecked && (
            <Box
              p={4}
              mb={5}
              bg="rgba(251, 191, 36, 0.08)"
              border="1px solid"
              borderColor="rgba(251, 191, 36, 0.35)"
              borderRadius="lg"
            >
              <Text
                fontSize="xs"
                fontWeight="semibold"
                color="status.warningFg"
                mb={3}
              >
                OR RECORD A SHORTFALL
              </Text>
              <Stack gap={3}>
                <Field.Root>
                  <Field.Label fontSize="xs">Shortfall pack count</Field.Label>
                  <Input
                    type="number"
                    min={0}
                    size="sm"
                    value={shortfallCount}
                    onChange={(e) => setShortfallCount(e.target.value)}
                  />
                </Field.Root>
                <Field.Root>
                  <Field.Label fontSize="xs">Shortfall notes</Field.Label>
                  <Textarea
                    size="sm"
                    placeholder="e.g., 2 Biryani packs missing seal on crate #2"
                    value={shortfallNotes}
                    onChange={(e) => setShortfallNotes(e.target.value)}
                  />
                </Field.Root>
              </Stack>
            </Box>
          )}

          {!canAttemptReceive && (
            <Box
              p={3}
              mb={4}
              bg="bg.elevated"
              border="1px solid"
              borderColor="border.subtle"
              borderRadius="md"
            >
              <Text fontSize="xs" color="fg.muted">
                &ldquo;Mark batch received&rdquo; unlocks once the batch order
                transitions to <strong>IN_TRANSIT</strong> (state machine
                check).
              </Text>
            </Box>
          )}

          {receiveError && (
            <Box
              role="alert"
              mb={4}
              p={3}
              bg="rgba(239, 68, 68, 0.14)"
              border="1px solid"
              borderColor="rgba(239, 68, 68, 0.4)"
              borderRadius="md"
            >
              <Text fontSize="sm" color="red.200">
                {receiveError}
              </Text>
            </Box>
          )}

          <Button
            minH="48px"
            w={{ base: 'full', lg: 'auto' }}
            px={6}
            fontSize="md"
            bg="accent.solid"
            color="fg.onBrand"
            _hover={{ bg: 'accent.hover' }}
            disabled={!canSubmit}
            loading={receiveMutation.isPending}
            onClick={handleMarkReceived}
          >
            Mark batch received
          </Button>
        </Box>
      )}

      <CaptainReconciliationPanel eventId={event.eventId} />
    </Box>
  );
}

export function CaptainDashboardPage() {
  const eventsQuery = useCaptainEventsQuery();
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  const assignedEvents: CaptainAssignedEvent[] = eventsQuery.data?.events ?? [];
  const activeEventId =
    selectedEventId && assignedEvents.some((e) => e.eventId === selectedEventId)
      ? selectedEventId
      : (assignedEvents[0]?.eventId ?? null);

  return (
    <Box>
      <Flex
        justify="space-between"
        align="center"
        mb={6}
        flexWrap="wrap"
        gap={4}
      >
        <Box>
          <Heading as="h1" size="xl">
            Campus Captain Dashboard
          </Heading>
          <Text color="fg.muted" fontSize="sm" mt={1}>
            Receive batch orders, verify sealed meal manifests, and reconcile
            pickups.
          </Text>
        </Box>
        <RouterLink to="/captain/scan">
          <Button
            minH="48px"
            px={6}
            fontSize="md"
            bg="accent.solid"
            color="fg.onBrand"
            _hover={{ bg: 'accent.hover' }}
          >
            Open QR Scanner
          </Button>
        </RouterLink>
      </Flex>

      {eventsQuery.isLoading && (
        <Stack gap={3}>
          <Skeleton height="84px" borderRadius="xl" />
          <Skeleton height="84px" borderRadius="xl" />
        </Stack>
      )}

      {eventsQuery.isError && (
        <Box
          role="alert"
          p={6}
          bg="rgba(239, 68, 68, 0.1)"
          border="1px solid"
          borderColor="rgba(239, 68, 68, 0.4)"
          borderRadius="xl"
        >
          <Text color="red.200" fontSize="sm" mb={3}>
            Could not load assigned captain events.
          </Text>
          <Button
            size="sm"
            variant="outline"
            borderColor="red.300"
            color="red.200"
            loading={eventsQuery.isFetching}
            onClick={() => void eventsQuery.refetch()}
          >
            Retry
          </Button>
        </Box>
      )}

      {!eventsQuery.isLoading &&
        !eventsQuery.isError &&
        assignedEvents.length === 0 && (
          <Box
            p={10}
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
              <ClipboardList size={22} aria-hidden="true" />
            </Flex>
            <Heading as="h2" size="md" mb={2}>
              No assigned events yet
            </Heading>
            <Text color="fg.muted" fontSize="sm" mb={4}>
              Events assigned to you will appear here with their batch manifest
              and sealed pack checklist.
            </Text>
            <Button
              minH="48px"
              px={5}
              variant="outline"
              borderColor="border.subtle"
              color="fg.default"
              loading={eventsQuery.isFetching}
              onClick={() => void eventsQuery.refetch()}
            >
              Refresh events
            </Button>
          </Box>
        )}

      {!eventsQuery.isLoading &&
        !eventsQuery.isError &&
        assignedEvents.length > 0 && (
          <Grid
            templateColumns={{ base: '1fr', lg: '320px 1fr' }}
            gap={6}
            alignItems="start"
          >
            {/* Assigned Events List */}
            <Stack gap={3}>
              <Text fontSize="xs" fontWeight="semibold" color="fg.muted">
                ASSIGNED EVENTS ({assignedEvents.length})
              </Text>
              {assignedEvents.map((evt) => {
                const isSelected = evt.eventId === activeEventId;
                return (
                  <Button
                    key={evt.eventId}
                    type="button"
                    variant="plain"
                    onClick={() => setSelectedEventId(evt.eventId)}
                    display="block"
                    textAlign="left"
                    height="auto"
                    whiteSpace="normal"
                    p={4}
                    bg="bg.surface"
                    border="2px solid"
                    borderColor={isSelected ? 'pulse.500' : 'border.subtle'}
                    borderRadius="xl"
                    _hover={{ borderColor: 'pulse.400' }}
                  >
                    <Flex justify="space-between" align="start" gap={2} mb={1}>
                      <Text fontWeight="bold" fontSize="sm" color="fg.default">
                        {evt.name}
                      </Text>
                      <EventStatusBadge status={evt.eventStatus} />
                    </Flex>
                    <Text fontSize="xs" color="fg.muted" mb={2}>
                      {evt.venue} · {evt.deliveryTime}
                    </Text>
                    <Flex justify="space-between" fontSize="xs">
                      <Text color="fg.muted">
                        {evt.lockedCount} meals · {evt.totalCollected} collected
                      </Text>
                      {evt.batchStatus && (
                        <Text color="pulse.300" fontWeight="semibold">
                          {evt.batchStatus}
                        </Text>
                      )}
                    </Flex>
                  </Button>
                );
              })}
            </Stack>

            {/* Selected Event Detail */}
            {activeEventId && (
              <CaptainEventDetailPanel
                key={activeEventId}
                eventId={activeEventId}
              />
            )}
          </Grid>
        )}
    </Box>
  );
}
