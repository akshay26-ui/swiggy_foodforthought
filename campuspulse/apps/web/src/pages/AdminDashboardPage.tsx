import {
  Box,
  Button,
  Flex,
  Heading,
  SimpleGrid,
  Skeleton,
  SkeletonText,
  Text,
} from '@chakra-ui/react';
import { Link as RouterLink } from 'react-router-dom';
import { EventStatusBadge } from '../components/EventStatusBadge';
import { SimulatedBadge } from '../components/SimulatedBadge';
import { SimulatedBanner } from '../components/SimulatedBanner';
import { useEventsQuery } from '../hooks/useApiQueries';
import { ApiClientError } from '../lib/api-client';
import { colors } from '../theme/tokens';

export function AdminDashboardPage() {
  const { data, isLoading, isError, error, refetch, isFetching } =
    useEventsQuery();

  const errorMessage =
    error instanceof ApiClientError
      ? error.message
      : 'Could not load platform events.';

  return (
    <Box>
      <Flex align="center" gap={3} mb={2} flexWrap="wrap">
        <Heading as="h1" size="xl">
          Admin Console
        </Heading>
        <SimulatedBadge label="DEMO ENVIRONMENT" />
      </Flex>
      <Text color="fg.muted" fontSize="sm" mb={4}>
        Platform-wide visibility across events, integrations, and audit trails.
      </Text>

      <Box mb={6}>
        <SimulatedBanner
          provider="SIMULATED_REFUNDS"
          message="Deadline-check refunds, PulseAI bids, payments, Swiggy ordering, delivery tracking, Instamart checkout, and Rescue Rack claims run in simulated mode."
        />
      </Box>

      {isLoading && (
        <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} gap={4}>
          {[0, 1, 2].map((idx) => (
            <Box
              key={idx}
              p={5}
              bg="bg.surface"
              border="1px solid"
              borderColor="border.subtle"
              borderRadius="xl"
            >
              <Skeleton height="24px" width="60%" mb={3} />
              <SkeletonText noOfLines={2} gap={2} />
            </Box>
          ))}
        </SimpleGrid>
      )}

      {!isLoading && isError && (
        <Box
          role="alert"
          p={6}
          bg="rgba(239, 68, 68, 0.1)"
          border="1px solid"
          borderColor="rgba(239, 68, 68, 0.4)"
          borderRadius="xl"
        >
          <Heading as="h2" size="sm" color="red.200" mb={1}>
            Unable to load platform events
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
          p={{ base: 6, md: 10 }}
          bg="bg.surface"
          border="1px dashed"
          borderColor="border.subtle"
          borderRadius="xl"
          textAlign="center"
        >
          <Heading as="h2" size="md" mb={2}>
            No events found
          </Heading>
          <Text color="fg.muted" fontSize="sm">
            Seed demo data or have an organiser create an event to inspect it
            here.
          </Text>
        </Box>
      )}

      {!isLoading && !isError && data && data.events.length > 0 && (
        <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} gap={4}>
          {data.events.map((event) => (
            <Box
              key={event.id}
              p={5}
              bg="bg.surface"
              border="1px solid"
              borderColor="border.subtle"
              borderRadius="xl"
              minW={0}
            >
              <Flex
                justify="space-between"
                align="start"
                mb={2}
                gap={2}
                flexWrap="wrap"
              >
                <Heading as="h2" size="md">
                  {event.name}
                </Heading>
                <EventStatusBadge status={event.status} />
              </Flex>
              <Text color="fg.muted" fontSize="sm" mb={3}>
                {event.venue}
              </Text>
              <RouterLink
                to={`/organiser/events/${event.id}`}
                style={{
                  color: colors.brand.orange,
                  fontSize: '0.875rem',
                  textDecoration: 'underline',
                }}
              >
                Inspect event →
              </RouterLink>
            </Box>
          ))}
        </SimpleGrid>
      )}
    </Box>
  );
}
