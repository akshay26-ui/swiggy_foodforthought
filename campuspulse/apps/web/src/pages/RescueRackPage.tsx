import {
  RESCUE_RACK_BANNER_TEXT,
  type RescueEligibilityStatus,
  type RescueItem,
} from '@campuspulse/shared';
import {
  Badge,
  Box,
  Button,
  Checkbox,
  Field,
  Flex,
  Heading,
  Input,
  SimpleGrid,
  Stack,
  Text,
} from '@chakra-ui/react';
import { useState } from 'react';
import { SimulatedBadge } from '../components/SimulatedBadge';
import { SimulatedBanner } from '../components/SimulatedBanner';
import {
  useClaimRescueItemMutation,
  useDisposeRescueItemMutation,
  useEvaluateRescueChecklistMutation,
  useRescueItemsQuery,
} from '../hooks/useApiQueries';
import { useAuth } from '../hooks/useAuth';
import { ApiClientError } from '../lib/api-client';

const STATUS_STYLE: Readonly<
  Record<RescueEligibilityStatus, { bg: string; color: string }>
> = {
  PENDING: { bg: 'status.warningBg', color: 'status.warningFg' },
  ELIGIBLE: { bg: 'status.successBg', color: 'status.successFg' },
  INELIGIBLE: { bg: 'status.dangerBg', color: 'status.dangerFg' },
  CLAIMED: { bg: 'status.infoBg', color: 'status.infoFg' },
  DISPOSED: { bg: 'status.neutralBg', color: 'status.neutralFg' },
};

function getUseByNote(item: RescueItem): string {
  if (item.checklist?.notes) return item.checklist.notes;
  if (item.checklist?.evaluatedAt) {
    const expiry = new Date(
      new Date(item.checklist.evaluatedAt).getTime() + 2 * 60 * 60 * 1000,
    );
    return `Use by ${expiry.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })} (2h safe window — demo only)`;
  }
  return 'Use within 2 hours of inspection — demo only.';
}

function DemoDisclaimerBanner() {
  return (
    <Box mb={6}>
      <SimulatedBanner
        provider="SIMULATED_RESCUE_RACK"
        badgeLabel="DEMO ONLY"
        message={RESCUE_RACK_BANNER_TEXT}
      />
    </Box>
  );
}

function InspectorItemCard({ item }: { item: RescueItem }) {
  const evaluateMutation = useEvaluateRescueChecklistMutation();
  const claimMutation = useClaimRescueItemMutation();
  const disposeMutation = useDisposeRescueItemMutation();

  const [served, setServed] = useState(item.checklist?.served ?? false);
  const [opened, setOpened] = useState(item.checklist?.opened ?? false);
  const [withinTimeTempWindow, setWithinTimeTempWindow] = useState(
    item.checklist?.withinTimeTempWindow ?? false,
  );
  const [sealedAndLabelled, setSealedAndLabelled] = useState(
    item.checklist?.sealedAndLabelled ?? false,
  );
  const [withinShelfLife, setWithinShelfLife] = useState(
    item.checklist?.withinShelfLife ?? false,
  );
  const [notes, setNotes] = useState(item.checklist?.notes ?? '');

  const badge = STATUS_STYLE[item.eligibilityStatus];
  const hasChecklist = item.checklist !== null;
  const isFinalized =
    item.eligibilityStatus === 'CLAIMED' ||
    item.eligibilityStatus === 'DISPOSED';

  const actionError =
    evaluateMutation.error instanceof ApiClientError
      ? evaluateMutation.error.message
      : claimMutation.error instanceof ApiClientError
        ? claimMutation.error.message
        : disposeMutation.error instanceof ApiClientError
          ? disposeMutation.error.message
          : null;

  return (
    <Box
      p={5}
      bg="bg.surface"
      border="1px solid"
      borderColor={
        item.eligibilityStatus === 'ELIGIBLE'
          ? 'rgba(34, 197, 94, 0.4)'
          : item.eligibilityStatus === 'INELIGIBLE'
            ? 'rgba(239, 68, 68, 0.35)'
            : 'border.subtle'
      }
      borderRadius="xl"
    >
      <Flex justify="space-between" align="start" gap={2} mb={3} wrap="wrap">
        <Box>
          <Heading size="sm">{item.mealName ?? 'Prepared meal'}</Heading>
          <Text fontSize="xs" color="fg.muted">
            {item.eventName ?? 'Event'} ·{' '}
            <strong>{item.quantity} unclaimed pack(s)</strong>
          </Text>
        </Box>
        <Flex gap={1.5} align="center">
          <Badge bg={badge.bg} color={badge.color} fontSize="2xs">
            {item.eligibilityStatus}
          </Badge>
          <SimulatedBadge label="SIMULATED" />
        </Flex>
      </Flex>

      {/* Eligibility Result Summary */}
      {hasChecklist && (
        <Box
          p={3}
          mb={3}
          bg={
            item.eligibilityStatus === 'INELIGIBLE'
              ? 'rgba(239, 68, 68, 0.1)'
              : 'rgba(34, 197, 94, 0.1)'
          }
          border="1px solid"
          borderColor={
            item.eligibilityStatus === 'INELIGIBLE'
              ? 'rgba(239, 68, 68, 0.35)'
              : 'rgba(34, 197, 94, 0.35)'
          }
          borderRadius="md"
        >
          <Text
            fontSize="xs"
            fontWeight="bold"
            color={
              item.eligibilityStatus === 'INELIGIBLE' ? 'red.200' : 'green.200'
            }
          >
            Eligibility result: {item.eligibilityStatus}
          </Text>
          {item.checklist?.reason && (
            <Text fontSize="xs" color="red.200" mt={0.5}>
              Reason: {item.checklist.reason}
            </Text>
          )}
          {item.checklist?.evaluatedAt && (
            <Text fontSize="2xs" color="fg.muted" mt={0.5}>
              Evaluated at{' '}
              {new Date(item.checklist.evaluatedAt).toLocaleString()}
            </Text>
          )}
        </Box>
      )}

      {/* Inline Checklist Form per Item */}
      {!isFinalized && (
        <Stack
          gap={2}
          p={3.5}
          mb={4}
          bg="bg.elevated"
          border="1px solid"
          borderColor="border.subtle"
          borderRadius="lg"
        >
          <Text fontSize="2xs" fontWeight="semibold" color="fg.muted">
            ELIGIBILITY CHECKLIST
          </Text>
          <Checkbox.Root
            checked={served}
            onCheckedChange={(d) => setServed(Boolean(d.checked))}
          >
            <Checkbox.HiddenInput />
            <Checkbox.Control />
            <Checkbox.Label>
              <Text fontSize="xs">Served? (must be NO / unchecked)</Text>
            </Checkbox.Label>
          </Checkbox.Root>

          <Checkbox.Root
            checked={opened}
            onCheckedChange={(d) => setOpened(Boolean(d.checked))}
          >
            <Checkbox.HiddenInput />
            <Checkbox.Control />
            <Checkbox.Label>
              <Text fontSize="xs">Opened? (must be NO / unchecked)</Text>
            </Checkbox.Label>
          </Checkbox.Root>

          <Checkbox.Root
            checked={withinTimeTempWindow}
            onCheckedChange={(d) => setWithinTimeTempWindow(Boolean(d.checked))}
          >
            <Checkbox.HiddenInput />
            <Checkbox.Control />
            <Checkbox.Label>
              <Text fontSize="xs">
                Within time-temperature window? (organiser confirms)
              </Text>
            </Checkbox.Label>
          </Checkbox.Root>

          <Checkbox.Root
            checked={sealedAndLabelled}
            onCheckedChange={(d) => setSealedAndLabelled(Boolean(d.checked))}
          >
            <Checkbox.HiddenInput />
            <Checkbox.Control />
            <Checkbox.Label>
              <Text fontSize="xs">Sealed and labelled? (captain confirms)</Text>
            </Checkbox.Label>
          </Checkbox.Root>

          <Checkbox.Root
            checked={withinShelfLife}
            onCheckedChange={(d) => setWithinShelfLife(Boolean(d.checked))}
          >
            <Checkbox.HiddenInput />
            <Checkbox.Control />
            <Checkbox.Label>
              <Text fontSize="xs">Within shelf life? (organiser confirms)</Text>
            </Checkbox.Label>
          </Checkbox.Root>

          <Field.Root mt={1}>
            <Field.Label fontSize="2xs" color="fg.muted">
              Use-by / inspection note
            </Field.Label>
            <Input
              size="xs"
              placeholder="e.g., Sealed trays stored hot, consume by 10:30 PM"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field.Root>

          <Button
            mt={1}
            size="xs"
            bg="accent.solid"
            color="fg.onBrand"
            loading={evaluateMutation.isPending}
            onClick={() =>
              evaluateMutation.mutate({
                itemId: item.id,
                body: {
                  served,
                  opened,
                  withinTimeTempWindow,
                  sealedAndLabelled,
                  withinShelfLife,
                  ...(notes.trim() ? { notes: notes.trim() } : {}),
                },
              })
            }
          >
            Save &amp; evaluate checklist
          </Button>
        </Stack>
      )}

      {actionError && (
        <Text fontSize="xs" color="red.300" mb={2} role="alert">
          {actionError}
        </Text>
      )}

      <Flex gap={2} flexWrap="wrap">
        {item.eligibilityStatus === 'ELIGIBLE' && (
          <Button
            size="xs"
            bg="green.600"
            color="white"
            _hover={{ bg: 'green.500' }}
            loading={claimMutation.isPending}
            onClick={() => claimMutation.mutate(item.id)}
          >
            Simulated claim
          </Button>
        )}

        {(item.eligibilityStatus === 'PENDING' ||
          item.eligibilityStatus === 'ELIGIBLE' ||
          item.eligibilityStatus === 'INELIGIBLE') && (
          <Button
            size="xs"
            variant="outline"
            borderColor="red.400"
            color="red.200"
            disabled={!hasChecklist}
            loading={disposeMutation.isPending}
            onClick={() =>
              disposeMutation.mutate({
                itemId: item.id,
                body: {
                  reason:
                    item.checklist?.reason ?? 'Disposed after safety review',
                },
              })
            }
          >
            Mark disposed
          </Button>
        )}
      </Flex>
    </Box>
  );
}

function StudentRescueCard({ item }: { item: RescueItem }) {
  const claimMutation = useClaimRescueItemMutation();
  const isClaimed = item.eligibilityStatus === 'CLAIMED';
  const badge = STATUS_STYLE[item.eligibilityStatus];
  const claimError =
    claimMutation.error instanceof ApiClientError
      ? claimMutation.error.message
      : null;

  return (
    <Box
      p={5}
      bg="bg.surface"
      border="1px solid"
      borderColor={isClaimed ? 'rgba(56, 189, 248, 0.4)' : 'border.subtle'}
      borderRadius="xl"
    >
      <Flex justify="space-between" align="start" gap={2} mb={3} wrap="wrap">
        <Heading size="md">{item.mealName ?? 'Prepared meal pack'}</Heading>
        <Flex gap={1.5}>
          <Badge bg={badge.bg} color={badge.color} fontSize="2xs">
            {item.eligibilityStatus}
          </Badge>
          <SimulatedBadge label="SIMULATED" />
        </Flex>
      </Flex>

      <Stack gap={2} fontSize="sm" color="fg.muted" mb={4}>
        <Flex justify="space-between" gap={2}>
          <Text>Contents</Text>
          <Text color="fg.default" fontWeight="medium">
            {item.quantity} × {item.mealName ?? 'Meal pack'}
          </Text>
        </Flex>
        <Flex justify="space-between" gap={2}>
          <Text>Label</Text>
          <Badge
            bg="rgba(34, 197, 94, 0.14)"
            color="status.successFg"
            fontSize="2xs"
            px={2}
            py={0.5}
          >
            {item.checklist?.sealedAndLabelled
              ? 'Sealed & labelled'
              : 'Inspection required'}
          </Badge>
        </Flex>
        <Flex justify="space-between" gap={2}>
          <Text>Event</Text>
          <Text color="fg.default">{item.eventName ?? 'Campus event'}</Text>
        </Flex>
        <Box
          p={2.5}
          bg="bg.elevated"
          borderRadius="md"
          border="1px solid"
          borderColor="border.subtle"
        >
          <Text fontSize="2xs" color="fg.muted" fontWeight="semibold">
            USE-BY NOTE
          </Text>
          <Text fontSize="xs" color="fg.default" mt={0.5}>
            {getUseByNote(item)}
          </Text>
        </Box>
      </Stack>

      {claimError && (
        <Text fontSize="xs" color="red.300" mb={2} role="alert">
          {claimError}
        </Text>
      )}

      {isClaimed ? (
        <Text fontSize="xs" color="sky.300" fontWeight="semibold">
          Simulated claim recorded — demo only, no food transferred.
        </Text>
      ) : (
        <Button
          size="sm"
          width="full"
          bg="accent.solid"
          color="fg.onBrand"
          _hover={{ bg: 'accent.hover' }}
          loading={claimMutation.isPending}
          onClick={() => claimMutation.mutate(item.id)}
        >
          Simulated claim
        </Button>
      )}
    </Box>
  );
}

export function RescueRackPage() {
  const { user } = useAuth();
  const itemsQuery = useRescueItemsQuery();
  const isInspector =
    user?.role === 'ORGANISER' ||
    user?.role === 'CAPTAIN' ||
    user?.role === 'ADMIN';

  const allItems = itemsQuery.data?.items ?? [];
  const totalUnclaimed = allItems.reduce((sum, i) => sum + i.quantity, 0);
  const pendingCount = allItems.filter(
    (i) => i.eligibilityStatus === 'PENDING',
  ).length;
  const eligibleCount = allItems.filter(
    (i) => i.eligibilityStatus === 'ELIGIBLE',
  ).length;
  const ineligibleCount = allItems.filter(
    (i) => i.eligibilityStatus === 'INELIGIBLE',
  ).length;

  const studentItems = allItems.filter(
    (i) =>
      i.eligibilityStatus === 'ELIGIBLE' || i.eligibilityStatus === 'CLAIMED',
  );

  return (
    <Box>
      <DemoDisclaimerBanner />

      <Flex justify="space-between" align="center" mb={6} wrap="wrap" gap={3}>
        <Box>
          <Heading as="h1" size="xl">
            Rescue Rack
          </Heading>
          <Text color="fg.muted" fontSize="sm" mt={1}>
            {isInspector
              ? 'Captain & Organiser inspection view: review unclaimed meals and complete safety eligibility checklists.'
              : 'Eligible surplus meal packs from completed campus events (simulated demo).'}
          </Text>
        </Box>
        <Badge
          bg="accent.subtle"
          color="pulse.300"
          px={3}
          py={1}
          borderRadius="full"
          fontSize="xs"
        >
          {isInspector ? 'INSPECTOR VIEW' : 'STUDENT VIEW'}
        </Badge>
      </Flex>

      {/* Captain / Organiser Summary Metrics */}
      {isInspector && (
        <SimpleGrid columns={{ base: 2, md: 4 }} gap={4} mb={6}>
          <Box
            p={4}
            bg="bg.surface"
            border="1px solid"
            borderColor="border.subtle"
            borderRadius="xl"
          >
            <Text fontSize="2xs" color="fg.muted">
              TOTAL UNCLAIMED PACKS
            </Text>
            <Heading size="lg" fontVariantNumeric="tabular-nums">
              {totalUnclaimed}
            </Heading>
          </Box>
          <Box
            p={4}
            bg="bg.surface"
            border="1px solid"
            borderColor="border.subtle"
            borderRadius="xl"
          >
            <Text fontSize="2xs" color="fg.muted">
              PENDING CHECKLIST
            </Text>
            <Heading
              size="lg"
              color="status.warningFg"
              fontVariantNumeric="tabular-nums"
            >
              {pendingCount}
            </Heading>
          </Box>
          <Box
            p={4}
            bg="bg.surface"
            border="1px solid"
            borderColor="border.subtle"
            borderRadius="xl"
          >
            <Text fontSize="2xs" color="fg.muted">
              ELIGIBLE
            </Text>
            <Heading
              size="lg"
              color="green.300"
              fontVariantNumeric="tabular-nums"
            >
              {eligibleCount}
            </Heading>
          </Box>
          <Box
            p={4}
            bg="bg.surface"
            border="1px solid"
            borderColor="border.subtle"
            borderRadius="xl"
          >
            <Text fontSize="2xs" color="fg.muted">
              INELIGIBLE
            </Text>
            <Heading
              size="lg"
              color="red.300"
              fontVariantNumeric="tabular-nums"
            >
              {ineligibleCount}
            </Heading>
          </Box>
        </SimpleGrid>
      )}

      {itemsQuery.isLoading && (
        <SimpleGrid columns={{ base: 1, md: 2 }} gap={5}>
          {[0, 1].map((idx) => (
            <Box
              key={idx}
              p={5}
              bg="bg.surface"
              border="1px solid"
              borderColor="border.subtle"
              borderRadius="xl"
              minH="160px"
            >
              <Text fontSize="sm" color="fg.muted">
                Loading rescue items…
              </Text>
            </Box>
          ))}
        </SimpleGrid>
      )}

      {itemsQuery.isError && (
        <Box
          role="alert"
          p={5}
          bg="rgba(239, 68, 68, 0.1)"
          border="1px solid"
          borderColor="rgba(239, 68, 68, 0.4)"
          borderRadius="xl"
        >
          <Text fontSize="sm" color="red.200" mb={3}>
            Could not load Rescue Rack items.
          </Text>
          <Button
            size="sm"
            variant="outline"
            borderColor="red.300"
            color="red.200"
            loading={itemsQuery.isFetching}
            onClick={() => void itemsQuery.refetch()}
          >
            Retry
          </Button>
        </Box>
      )}

      {!itemsQuery.isLoading &&
        !itemsQuery.isError &&
        isInspector &&
        (allItems.length === 0 ? (
          <Box
            p={10}
            bg="bg.surface"
            border="1px dashed"
            borderColor="border.subtle"
            borderRadius="xl"
            textAlign="center"
          >
            <Heading size="md" mb={2}>
              No unclaimed items yet
            </Heading>
            <Text color="fg.muted" fontSize="sm">
              Generate unclaimed meals after an event pickup window closes to
              begin eligibility inspection.
            </Text>
          </Box>
        ) : (
          <SimpleGrid columns={{ base: 1, md: 2 }} gap={5}>
            {allItems.map((item) => (
              <InspectorItemCard key={item.id} item={item} />
            ))}
          </SimpleGrid>
        ))}

      {!itemsQuery.isLoading &&
        !itemsQuery.isError &&
        !isInspector &&
        (studentItems.length === 0 ? (
          <Box
            p={10}
            bg="bg.surface"
            border="1px dashed"
            borderColor="border.subtle"
            borderRadius="xl"
            textAlign="center"
          >
            <Heading size="md" mb={2}>
              No eligible rescue items right now
            </Heading>
            <Text color="fg.muted" fontSize="sm">
              Only meals that pass all five captain &amp; organiser safety
              checks appear here for simulated claiming.
            </Text>
          </Box>
        ) : (
          <SimpleGrid columns={{ base: 1, md: 2 }} gap={5}>
            {studentItems.map((item) => (
              <StudentRescueCard key={item.id} item={item} />
            ))}
          </SimpleGrid>
        ))}
    </Box>
  );
}
