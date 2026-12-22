import {
  Box,
  Button,
  Flex,
  Heading,
  SimpleGrid,
  Skeleton,
  SkeletonText,
  Stack,
  Tabs,
  Text,
} from '@chakra-ui/react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { DealDeskTab } from '../components/DealDeskTab';
import { EventStatusBadge } from '../components/EventStatusBadge';
import { EventStatusTimeline } from '../components/EventStatusTimeline';
import { LiveCounter } from '../components/LiveCounter';
import { ShareLinkQrCard } from '../components/ShareLinkQrCard';
import { useEventQuery, usePublishEventMutation } from '../hooks/useApiQueries';
import { ApiClientError } from '../lib/api-client';

function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function ConfigMetric({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Box
      p={4}
      bg="bg.surface"
      border="1px solid"
      borderColor="border.subtle"
      borderRadius="xl"
    >
      <Text fontSize="xs" color="fg.muted" mb={1}>
        {label}
      </Text>
      <Text fontSize="lg" fontWeight="semibold" color="fg.default">
        {value}
      </Text>
      {hint && (
        <Text fontSize="xs" color="fg.muted" mt={0.5}>
          {hint}
        </Text>
      )}
    </Box>
  );
}

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: event, isLoading, isError, error, refetch } = useEventQuery(id);
  const publishMutation = usePublishEventMutation();

  if (isLoading) {
    return (
      <Stack gap={5}>
        <Skeleton height="36px" width="280px" />
        <Skeleton height="100px" borderRadius="xl" />
        <SimpleGrid columns={{ base: 1, sm: 3 }} gap={4}>
          <Skeleton height="92px" borderRadius="xl" />
          <Skeleton height="92px" borderRadius="xl" />
          <Skeleton height="92px" borderRadius="xl" />
        </SimpleGrid>
        <SkeletonText noOfLines={4} />
      </Stack>
    );
  }

  if (isError || !event) {
    const loadError =
      error instanceof ApiClientError
        ? error.message
        : 'Unable to load event details.';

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
          Could not load event
        </Heading>
        <Text color="red.200" fontSize="sm" mb={4}>
          {loadError}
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
          <RouterLink to="/organiser">
            <Button size="sm" variant="ghost" color="fg.default">
              Back to events
            </Button>
          </RouterLink>
        </Flex>
      </Box>
    );
  }

  const publishError =
    publishMutation.error instanceof ApiClientError
      ? publishMutation.error.message
      : publishMutation.error
        ? 'Failed to publish event.'
        : null;

  const primarySlot = event.mealSlots[0];
  const split = event.config.vegNonvegSplit;

  return (
    <Box>
      <Flex
        justify="space-between"
        align="start"
        mb={6}
        flexWrap="wrap"
        gap={4}
      >
        <Box>
          <Flex align="center" gap={3} mb={1.5} flexWrap="wrap">
            <Heading as="h1" size="xl">
              {event.name}
            </Heading>
            <EventStatusBadge status={event.status} />
          </Flex>
          <Text color="fg.muted" fontSize="sm">
            {event.venue} · {formatDateTime(event.eventDate)}
          </Text>
        </Box>

        <Flex gap={2} align="center">
          <RouterLink to={`/organiser/events/${event.id}/analytics`}>
            <Button
              size="sm"
              variant="outline"
              borderColor="border.subtle"
              color="fg.default"
            >
              Analytics
            </Button>
          </RouterLink>
          <RouterLink to="/organiser">
            <Button
              size="sm"
              variant="outline"
              borderColor="border.subtle"
              color="fg.default"
            >
              All events
            </Button>
          </RouterLink>
          {event.status === 'DRAFT' && (
            <Button
              size="sm"
              bg="accent.solid"
              color="fg.onBrand"
              _hover={{ bg: 'accent.hover' }}
              loading={publishMutation.isPending}
              onClick={() => publishMutation.mutate(event.id)}
            >
              Publish event
            </Button>
          )}
        </Flex>
      </Flex>

      {publishError && (
        <Box
          role="alert"
          mb={5}
          p={3}
          borderRadius="md"
          bg="rgba(239, 68, 68, 0.14)"
          border="1px solid"
          borderColor="rgba(239, 68, 68, 0.4)"
        >
          <Text color="red.200" fontSize="sm">
            {publishError}
          </Text>
        </Box>
      )}

      <Tabs.Root defaultValue="overview" variant="line">
        <Tabs.List
          borderColor="border.subtle"
          mb={6}
          overflowX="auto"
          flexWrap="nowrap"
        >
          <Tabs.Trigger value="overview" color="fg.muted">
            Overview
          </Tabs.Trigger>
          <Tabs.Trigger value="deal-desk" color="fg.muted">
            Deal Desk
          </Tabs.Trigger>
          <Tabs.Trigger value="participants" color="fg.muted">
            Participants
          </Tabs.Trigger>
          <Tabs.Trigger value="settings" color="fg.muted">
            Settings
          </Tabs.Trigger>
        </Tabs.List>

        {/* OVERVIEW TAB */}
        <Tabs.Content value="overview">
          <Stack gap={6}>
            <LiveCounter
              eventId={event.id}
              shareToken={event.shareToken}
              initialLocked={event.lockedCount}
              initialTarget={event.targetParticipants}
              minThreshold={event.config.minThreshold}
            />

            <EventStatusTimeline status={event.status} />

            {event.shareToken && (
              <ShareLinkQrCard shareToken={event.shareToken} />
            )}

            <Box>
              <Text fontSize="xs" fontWeight="semibold" color="fg.muted" mb={3}>
                EVENT CONFIGURATION
              </Text>
              <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} gap={4}>
                <ConfigMetric
                  label="Per-person budget"
                  value={`₹${event.config.budgetPerPerson}`}
                  hint={`Sponsor: ₹${event.config.sponsorContribution}`}
                />
                <ConfigMetric
                  label="Locked / Target"
                  value={`${event.lockedCount} / ${event.targetParticipants}`}
                  hint={`Expected: ${event.config.expectedParticipants ?? event.targetParticipants}`}
                />
                <ConfigMetric
                  label="Minimum threshold"
                  value={`${event.config.minThreshold}`}
                  hint={
                    event.config.autoOrderEnabled
                      ? 'Auto-order enabled'
                      : 'Manual approval'
                  }
                />
                <ConfigMetric
                  label="Meal slot & delivery"
                  value={`${primarySlot?.slot ?? 'DINNER'} · ${event.config.deliveryTime}`}
                  hint={`Deadline: ${formatDateTime(event.config.selectionDeadline)}`}
                />
              </SimpleGrid>
            </Box>
          </Stack>
        </Tabs.Content>

        {/* DEAL DESK TAB */}
        <Tabs.Content value="deal-desk">
          <DealDeskTab event={event} />
        </Tabs.Content>

        {/* PARTICIPANTS TAB (Placeholder) */}
        <Tabs.Content value="participants">
          <Box
            p={8}
            bg="bg.surface"
            border="1px solid"
            borderColor="border.subtle"
            borderRadius="xl"
          >
            <Heading size="md" mb={2}>
              Participants
            </Heading>
            <Text color="fg.muted" fontSize="sm" mb={2}>
              Currently locked: {event.lockedCount} / {event.targetParticipants}{' '}
              participants.
            </Text>
            <Text color="fg.muted" fontSize="sm">
              Participant registrations, meal selections, and simulated payment
              statuses will appear here once student ordering is implemented.
            </Text>
          </Box>
        </Tabs.Content>

        {/* SETTINGS TAB */}
        <Tabs.Content value="settings">
          <Box
            p={6}
            bg="bg.surface"
            border="1px solid"
            borderColor="border.subtle"
            borderRadius="xl"
          >
            <Heading size="md" mb={1}>
              Event Settings
            </Heading>
            <Text color="fg.muted" fontSize="sm" mb={6}>
              Snapshot of ordering rules saved when this event was created.
              In-place editing is not yet available.
            </Text>

            <Stack gap={3} fontSize="sm" maxW="xl">
              <Flex
                justify="space-between"
                pb={2}
                borderBottom="1px solid"
                borderColor="border.subtle"
              >
                <Text color="fg.muted">Event ID</Text>
                <Text fontFamily="mono" fontSize="xs">
                  {event.id}
                </Text>
              </Flex>
              <Flex
                justify="space-between"
                pb={2}
                borderBottom="1px solid"
                borderColor="border.subtle"
              >
                <Text color="fg.muted">Auto-order at threshold</Text>
                <Text fontWeight="medium">
                  {event.config.autoOrderEnabled ? 'Enabled' : 'Disabled'}
                </Text>
              </Flex>
              <Flex
                justify="space-between"
                pb={2}
                borderBottom="1px solid"
                borderColor="border.subtle"
              >
                <Text color="fg.muted">Veg / Non-veg split</Text>
                <Text fontWeight="medium">
                  {split
                    ? `${split.veg} veg / ${split.nonVeg} non-veg`
                    : 'Not specified'}
                </Text>
              </Flex>
              <Flex
                justify="space-between"
                pb={2}
                borderBottom="1px solid"
                borderColor="border.subtle"
              >
                <Text color="fg.muted">Selection deadline</Text>
                <Text fontWeight="medium">
                  {formatDateTime(event.config.selectionDeadline)}
                </Text>
              </Flex>
              <Flex
                justify="space-between"
                pb={2}
                borderBottom="1px solid"
                borderColor="border.subtle"
              >
                <Text color="fg.muted">Sponsor contribution</Text>
                <Text fontWeight="medium">
                  ₹{event.config.sponsorContribution}
                </Text>
              </Flex>
              <Flex justify="space-between">
                <Text color="fg.muted">Expected participants</Text>
                <Text fontWeight="medium">
                  {event.config.expectedParticipants ??
                    event.config.targetParticipants}
                </Text>
              </Flex>
            </Stack>
          </Box>
        </Tabs.Content>
      </Tabs.Root>
    </Box>
  );
}
