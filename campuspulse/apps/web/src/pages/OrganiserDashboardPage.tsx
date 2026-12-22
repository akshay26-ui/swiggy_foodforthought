import type { EventSummary } from '@campuspulse/shared';
import {
  Box,
  Button,
  Flex,
  Heading,
  SimpleGrid,
  Skeleton,
  SkeletonText,
  Stack,
  Text,
} from '@chakra-ui/react';
import { Link as RouterLink } from 'react-router-dom';
import { EventStatusBadge } from '../components/EventStatusBadge';
import { LiveCounter } from '../components/LiveCounter';
import { useEventsQuery } from '../hooks/useApiQueries';
import { ApiClientError } from '../lib/api-client';
import { colors } from '../theme/tokens';

function formatEventDate(isoString: string): string {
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

function EventCardSkeleton() {
  return (
    <Box
      p={5}
      bg="bg.surface"
      border="1px solid"
      borderColor="border.subtle"
      borderRadius="xl"
    >
      <Flex justify="space-between" align="center" gap={3} mb={4}>
        <Skeleton height="22px" width="60%" />
        <Skeleton height="20px" width="72px" borderRadius="full" />
      </Flex>
      <SkeletonText noOfLines={2} gap={2} mb={5} />
      <Skeleton height="12px" width="45%" mb={2} />
      <Skeleton height="8px" width="100%" borderRadius="full" mb={5} />
      <Skeleton height="32px" width="110px" borderRadius="md" />
    </Box>
  );
}

function EventCard({ event }: { event: EventSummary }) {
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
      transition="border-color 0.15s ease"
      _hover={{ borderColor: 'pulse.500' }}
    >
      <Box>
        <Flex justify="space-between" align="start" gap={3} mb={2}>
          <Heading size="md" lineHeight="short">
            {event.name}
          </Heading>
          <EventStatusBadge status={event.status} />
        </Flex>

        <Stack gap={0.5} mb={5} fontSize="sm" color="fg.muted">
          <Text>{formatEventDate(event.eventDate)}</Text>
          <Text truncate>{event.venue}</Text>
        </Stack>

        <Box mb={5}>
          <LiveCounter
            eventId={event.id}
            shareToken={event.shareToken}
            initialLocked={event.lockedCount}
            initialTarget={event.targetParticipants}
            minThreshold={event.minThreshold}
            compact
          />
          <Text fontSize="xs" color="fg.muted" mt={1.5}>
            Minimum threshold: {event.minThreshold} participants
          </Text>
        </Box>
      </Box>

      <Flex justify="space-between" align="center" gap={2}>
        <RouterLink to={`/organiser/events/${event.id}`}>
          <Button
            size="sm"
            variant="outline"
            borderColor="border.subtle"
            color="fg.default"
            _hover={{ borderColor: 'pulse.500', bg: 'accent.subtle' }}
          >
            Manage event
          </Button>
        </RouterLink>
        {event.shareToken && (
          <RouterLink
            to={`/student/events/${event.shareToken}`}
            style={{
              color: colors.brand.orange,
              fontSize: '0.75rem',
              textDecoration: 'underline',
            }}
          >
            Share link ↗
          </RouterLink>
        )}
      </Flex>
    </Box>
  );
}

export function OrganiserDashboardPage() {
  const { data, isLoading, isError, error, refetch, isFetching } =
    useEventsQuery();

  const errorMessage =
    error instanceof ApiClientError
      ? error.message
      : 'Could not load your events. Please check that the API server is running.';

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
            Your Events
          </Heading>
          <Text color="fg.muted" fontSize="sm" mt={1}>
            Track locked participants, publishing status, and order readiness.
          </Text>
        </Box>
        <RouterLink to="/organiser/events/new">
          <Button
            bg="accent.solid"
            color="fg.onBrand"
            _hover={{ bg: 'accent.hover' }}
          >
            Create event
          </Button>
        </RouterLink>
      </Flex>

      {isLoading && (
        <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} gap={5}>
          <EventCardSkeleton />
          <EventCardSkeleton />
          <EventCardSkeleton />
        </SimpleGrid>
      )}

      {!isLoading && isError && (
        <Box
          role="alert"
          p={6}
          bg="rgba(239, 68, 68, 0.1)"
          border="1px solid"
          borderColor="rgba(239, 68, 68, 0.35)"
          borderRadius="xl"
        >
          <Heading size="sm" color="red.200" mb={1}>
            Failed to load events
          </Heading>
          <Text color="red.200" fontSize="sm" mb={4}>
            {errorMessage}
          </Text>
          <Button
            size="sm"
            variant="outline"
            borderColor="red.300"
            color="red.200"
            loading={isFetching}
            onClick={() => void refetch()}
          >
            Retry
          </Button>
        </Box>
      )}

      {!isLoading && !isError && data && data.events.length === 0 && (
        <Box
          p={12}
          bg="bg.surface"
          border="1px dashed"
          borderColor="border.subtle"
          borderRadius="xl"
          textAlign="center"
        >
          <Heading size="md" mb={2}>
            No events yet
          </Heading>
          <Text color="fg.muted" fontSize="sm" maxW="md" mx="auto" mb={6}>
            Create your first campus event to negotiate vendor deals, publish a
            student share link, and unlock group pricing tiers.
          </Text>
          <RouterLink to="/organiser/events/new">
            <Button
              bg="accent.solid"
              color="fg.onBrand"
              _hover={{ bg: 'accent.hover' }}
            >
              Create event
            </Button>
          </RouterLink>
        </Box>
      )}

      {!isLoading && !isError && data && data.events.length > 0 && (
        <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} gap={5}>
          {data.events.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </SimpleGrid>
      )}
    </Box>
  );
}
