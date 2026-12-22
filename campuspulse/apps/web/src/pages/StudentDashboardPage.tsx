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
import { useEventsQuery } from '../hooks/useApiQueries';
import { ApiClientError } from '../lib/api-client';

export function StudentDashboardPage() {
  const { data, isLoading, isError, error, refetch, isFetching } =
    useEventsQuery();

  const errorMessage =
    error instanceof ApiClientError
      ? error.message
      : 'Could not load open events. Please try again.';

  return (
    <Box>
      <Heading as="h1" size="xl" mb={1}>
        Open Campus Events
      </Heading>
      <Text color="fg.muted" fontSize="sm" mb={6}>
        Browse open events, lock your meal, and track live group pricing.
      </Text>

      {isLoading && (
        <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} gap={5}>
          {[0, 1, 2].map((idx) => (
            <Box
              key={idx}
              p={5}
              bg="bg.surface"
              border="1px solid"
              borderColor="border.subtle"
              borderRadius="xl"
            >
              <Skeleton height="24px" width="65%" mb={3} />
              <SkeletonText noOfLines={2} gap={2} mb={4} />
              <Skeleton height="32px" width="110px" borderRadius="md" />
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
            Unable to load events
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
            No open events right now
          </Heading>
          <Text color="fg.muted" fontSize="sm">
            Check back once an organiser publishes an event share link.
          </Text>
        </Box>
      )}

      {!isLoading && !isError && data && data.events.length > 0 && (
        <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} gap={5}>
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
                mb={3}
                gap={2}
                flexWrap="wrap"
              >
                <Heading as="h2" size="md" lineHeight="short">
                  {event.name}
                </Heading>
                <EventStatusBadge status={event.status} />
              </Flex>
              <Text color="fg.muted" fontSize="sm" mb={4}>
                {event.venue}
              </Text>
              {event.shareToken && (
                <RouterLink to={`/student/events/${event.shareToken}`}>
                  <Button
                    size="sm"
                    bg="accent.solid"
                    color="fg.onBrand"
                    _hover={{ bg: 'accent.hover' }}
                  >
                    View Event
                  </Button>
                </RouterLink>
              )}
            </Box>
          ))}
        </SimpleGrid>
      )}
    </Box>
  );
}
