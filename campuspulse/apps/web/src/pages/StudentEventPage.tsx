import {
  Badge,
  Box,
  Button,
  Flex,
  Grid,
  Heading,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
} from '@chakra-ui/react';
import { Clock, UtensilsCrossed } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { DemoPaymentModal } from '../components/DemoPaymentModal';
import { EventStatusBadge } from '../components/EventStatusBadge';
import { LiveCounter } from '../components/LiveCounter';
import { PickupPassCard } from '../components/PickupPassCard';
import { SimulatedBanner } from '../components/SimulatedBanner';
import {
  CategoryTile,
  DeliveryTimeBadge,
  Lane,
  MealCard,
  SimulatedBadge,
} from '../components/ui';
import {
  useEventMenuQuery,
  useMyParticipantQuery,
  usePublicEventQuery,
  useSelectMealMutation,
} from '../hooks/useApiQueries';
import { useAuth } from '../hooks/useAuth';
import { ApiClientError } from '../lib/api-client';

function formatEventDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function formatDeadlineCountdown(
  deadlineIso: string,
  nowMs: number,
): { text: string; closed: boolean } {
  const diffMs = new Date(deadlineIso).getTime() - nowMs;
  if (Number.isNaN(diffMs) || diffMs <= 0) {
    return { text: 'Selection closed', closed: true };
  }
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  parts.push(`${hours}h`);
  parts.push(`${String(minutes).padStart(2, '0')}m`);
  parts.push(`${String(seconds).padStart(2, '0')}s`);
  return { text: `${parts.join(' ')} left`, closed: false };
}

type CategoryFilter = 'all' | 'thali' | 'dosa' | 'biryani';

const CATEGORY_TILES: Array<{
  id: CategoryFilter;
  label: string;
  subtitle: string;
  variant: 'default' | 'thali' | 'dosa' | 'biryani';
}> = [
  { id: 'all', label: 'All Meals', subtitle: 'Full menu', variant: 'default' },
  {
    id: 'thali',
    label: 'Thali',
    subtitle: 'Complete plates',
    variant: 'thali',
  },
  { id: 'dosa', label: 'Dosa', subtitle: 'South Indian', variant: 'dosa' },
  {
    id: 'biryani',
    label: 'Biryani',
    subtitle: 'Dum-cooked',
    variant: 'biryani',
  },
];

export function StudentEventPage() {
  const { shareToken } = useParams<{ shareToken: string }>();
  const location = useLocation();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  const eventQuery = usePublicEventQuery(shareToken);
  const event = eventQuery.data;

  const menuQuery = useEventMenuQuery(isAuthenticated ? event?.id : undefined);
  const myParticipantQuery = useMyParticipantQuery(
    isAuthenticated ? event?.id : undefined,
  );
  const selectMealMutation = useSelectMealMutation(event?.id ?? '');

  useEffect(() => {
    if (!event) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [event]);

  if (authLoading) {
    return (
      <Stack gap={5}>
        <Skeleton height="160px" borderRadius="md" />
        <Skeleton height="120px" borderRadius="md" />
      </Stack>
    );
  }

  // Require login: redirect to /login and return straight back here after auth
  if (!isAuthenticated) {
    const nextPath = encodeURIComponent(
      `${location.pathname}${location.search}`,
    );
    return <Navigate to={`/login?next=${nextPath}`} replace />;
  }

  if (eventQuery.isLoading) {
    return (
      <Stack gap={5}>
        <Skeleton height="160px" borderRadius="md" />
        <Grid templateColumns={{ base: '1fr', lg: '320px 1fr' }} gap={4}>
          <Skeleton height="136px" borderRadius="md" />
          <Skeleton height="136px" borderRadius="md" />
        </Grid>
        <SimpleGrid columns={{ base: 2, sm: 4 }} gap={3}>
          <Skeleton height="110px" borderRadius="md" />
          <Skeleton height="110px" borderRadius="md" />
          <Skeleton height="110px" borderRadius="md" />
          <Skeleton height="110px" borderRadius="md" />
        </SimpleGrid>
      </Stack>
    );
  }

  if (eventQuery.isError || !event) {
    return (
      <Box
        role="alert"
        p={6}
        bg="status.dangerBg"
        border="1px solid"
        borderColor="status.dangerBorder"
        borderRadius="md"
      >
        <Text color="status.dangerFg" fontSize="sm" mb={3} fontWeight="600">
          Event link is invalid or not yet published.
        </Text>
        <Button
          size="sm"
          variant="outline"
          borderColor="status.dangerBorder"
          color="status.dangerFg"
          loading={eventQuery.isFetching}
          onClick={() => void eventQuery.refetch()}
        >
          Retry
        </Button>
      </Box>
    );
  }

  const allowance = event.config.budgetPerPerson;
  const countdown = formatDeadlineCountdown(
    event.config.selectionDeadline,
    nowMs,
  );
  const participant = myParticipantQuery.data?.participant ?? null;
  const serverBreakdown = myParticipantQuery.data?.breakdown ?? null;
  const selectedMealId = participant?.mealId ?? null;
  const approvedItems = menuQuery.data?.items ?? [];
  const selectedMeal =
    approvedItems.find((item) => item.mealId === selectedMealId) ?? null;

  const filteredItems =
    categoryFilter === 'all'
      ? approvedItems
      : approvedItems.filter((item) =>
          item.name.toLowerCase().includes(categoryFilter),
        );

  const visibleItems = filteredItems.length > 0 ? filteredItems : approvedItems;

  const isOrderPlacedOrLater =
    event.status === 'ORDER_PLACED' ||
    event.status === 'IN_TRANSIT' ||
    event.status === 'RECEIVED' ||
    event.status === 'DISTRIBUTING' ||
    event.status === 'COMPLETED';

  const isParticipantLocked =
    participant?.status === 'LOCKED' ||
    participant?.status === 'COLLECTED' ||
    participant?.status === 'CANCELLED';

  const showPickupPass =
    isOrderPlacedOrLater &&
    (participant?.status === 'LOCKED' || participant?.status === 'COLLECTED');

  const handleSelectMeal = (mealId: string) => {
    selectMealMutation.reset();
    selectMealMutation.mutate({
      participantOrEventId: participant?.id ?? event.id,
      body: { mealId, eventId: event.id },
    });
  };

  const selectionError =
    selectMealMutation.error instanceof ApiClientError
      ? selectMealMutation.error.message
      : selectMealMutation.error
        ? 'Could not save meal selection.'
        : null;

  const amountDue = serverBreakdown?.amountDue ?? 0;

  return (
    <Box
      pb={{ base: selectedMeal && !isParticipantLocked ? '84px' : 0, lg: 0 }}
    >
      <Box mb={4}>
        <SimulatedBanner
          provider="SIMULATED_PAYMENT"
          message="Prepayments on this page are simulated — no real money is charged. Live counter updates and QR pass verification run on the backend."
        />
      </Box>

      {/* Full-width orange-to-yellow gradient event header (160px tall on mobile) */}
      <Box
        mx={{ base: -4, lg: 0 }}
        mb={5}
        minH={{ base: '160px', lg: '180px' }}
        px={{ base: 4, lg: 7 }}
        py={{ base: 5, lg: 6 }}
        borderRadius={{ base: 'none', lg: 'md' }}
        style={{ backgroundImage: 'var(--cp-offer-gradient)' }}
        color="fg.onBrand"
        display="flex"
        flexDirection="column"
        justifyContent="space-between"
        gap={4}
        boxShadow="soft"
      >
        <Flex
          justify="space-between"
          align={{ base: 'flex-start', lg: 'center' }}
          gap={3}
          direction={{ base: 'column', lg: 'row' }}
        >
          <Box minW={0}>
            <Flex align="center" gap={2} mb={2} flexWrap="wrap">
              <EventStatusBadge status={event.status} />
              <Box bg="bg.card" borderRadius="full" display="inline-flex">
                <SimulatedBadge label="SIMULATED PAYMENT" />
              </Box>
            </Flex>
            <Heading
              as="h1"
              size={{ base: 'xl', lg: '2xl' }}
              fontWeight="700"
              letterSpacing="-0.02em"
              color="fg.onBrand"
            >
              {event.name}
            </Heading>
            <Text fontSize="sm" fontWeight="600" color="fg.onBrand" mt={1}>
              {formatEventDate(event.eventDate)} · {event.venue}
            </Text>
          </Box>

          <Flex align="center" gap={2.5} flexWrap="wrap">
            <DeliveryTimeBadge
              time={event.config.deliveryTime}
              label="Delivery"
            />
            <Box
              px={3}
              py={1.5}
              borderRadius="full"
              bg={countdown.closed ? 'status.dangerBg' : 'bg.card'}
              color={countdown.closed ? 'status.dangerFg' : 'fg.default'}
              border="1px solid"
              borderColor={
                countdown.closed ? 'status.dangerBorder' : 'border.subtle'
              }
              display="inline-flex"
              alignItems="center"
              gap={1.5}
              fontSize="xs"
              fontWeight="700"
              fontVariantNumeric="tabular-nums"
              whiteSpace="nowrap"
            >
              <Clock size={13} aria-hidden="true" />
              {countdown.text}
            </Box>
          </Flex>
        </Flex>
      </Box>

      {/* Allowance Card + Live Counter */}
      <Grid
        templateColumns={{ base: '1fr', lg: '320px 1fr' }}
        gap={4}
        mb={6}
        alignItems="stretch"
      >
        <Box
          p={5}
          bg="bg.card"
          border="1px solid"
          borderColor="border.subtle"
          borderRadius="md"
          boxShadow="soft"
          display="flex"
          flexDirection="column"
          justifyContent="center"
        >
          <Text fontSize="xs" color="fg.muted" fontWeight="700" mb={1}>
            Your meal allowance
          </Text>
          <Text
            fontSize={{ base: '4xl', lg: '5xl' }}
            fontWeight="800"
            lineHeight="1"
            letterSpacing="-0.02em"
            fontVariantNumeric="tabular-nums"
            color="fg.default"
          >
            {allowance > 0 ? `₹${allowance}` : '₹0'}
          </Text>
          <Text fontSize="xs" color="fg.muted" mt={2}>
            {allowance > 0
              ? 'Meals at or below allowance are Included. Pay only the upgrade difference.'
              : 'Participant-funded — you pay the full meal price.'}
          </Text>
        </Box>

        <LiveCounter
          eventId={event.id}
          shareToken={event.shareToken}
          initialTarget={event.config.targetParticipants}
          minThreshold={event.config.minThreshold}
        />
      </Grid>

      <Grid
        templateColumns={{ base: '1fr', lg: '2fr 1fr' }}
        gap={6}
        alignItems="start"
      >
        {/* Left: Category Tiles + Approved Menu Lane */}
        <Stack gap={6} minW={0}>
          {/* CategoryTile row for meal types */}
          <Box>
            <Heading as="h2" size="md" mb={3} color="fg.default">
              Meal categories
            </Heading>
            <SimpleGrid columns={{ base: 2, sm: 4 }} gap={3}>
              {CATEGORY_TILES.map((cat) => (
                <Box
                  key={cat.id}
                  borderRadius="md"
                  border={categoryFilter === cat.id ? '2px solid' : '2px solid'}
                  borderColor={
                    categoryFilter === cat.id ? 'accent.solid' : 'transparent'
                  }
                >
                  <CategoryTile
                    label={cat.label}
                    subtitle={cat.subtitle}
                    variant={cat.variant}
                    onClick={() => setCategoryFilter(cat.id)}
                  />
                </Box>
              ))}
            </SimpleGrid>
          </Box>

          {/* Menu Error / Loading / Empty / Lane */}
          <Box minW={0}>
            {selectionError && (
              <Box
                role="alert"
                mb={4}
                p={3}
                bg="status.dangerBg"
                border="1px solid"
                borderColor="status.dangerBorder"
                borderRadius="md"
              >
                <Text color="status.dangerFg" fontSize="sm" fontWeight="600">
                  {selectionError}
                </Text>
              </Box>
            )}

            {menuQuery.isLoading && (
              <SimpleGrid columns={{ base: 1, sm: 2, lg: 3 }} gap={4}>
                <Skeleton height="260px" borderRadius="md" />
                <Skeleton height="260px" borderRadius="md" />
                <Skeleton height="260px" borderRadius="md" />
              </SimpleGrid>
            )}

            {!menuQuery.isLoading && approvedItems.length === 0 && (
              <Box
                p={8}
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
                  <UtensilsCrossed size={22} aria-hidden="true" />
                </Flex>
                <Heading as="h2" size="sm" mb={1}>
                  Menu not approved yet
                </Heading>
                <Text color="fg.muted" fontSize="sm" mb={4}>
                  Check back once the organiser approves a restaurant deal.
                </Text>
                <Button
                  size="sm"
                  variant="outline"
                  borderColor="border.subtle"
                  color="fg.default"
                  loading={menuQuery.isFetching}
                  onClick={() => void menuQuery.refetch()}
                >
                  Refresh menu
                </Button>
              </Box>
            )}

            {approvedItems.length > 0 && (
              <Lane
                title="Choose your meal"
                seeAllLabel={
                  categoryFilter === 'all' ? undefined : 'Show all meals'
                }
                onSeeAll={
                  categoryFilter === 'all'
                    ? undefined
                    : () => setCategoryFilter('all')
                }
              >
                {visibleItems.map((meal) => {
                  const isSelected = selectedMealId === meal.mealId;
                  const state =
                    meal.price <= allowance ? 'included' : 'upgrade';

                  return (
                    <Box key={meal.mealId} w={{ base: '240px', lg: '260px' }}>
                      <MealCard
                        name={meal.name}
                        description={meal.description || 'Approved event meal'}
                        price={meal.price}
                        isVeg={meal.isVeg}
                        allowance={allowance}
                        selected={isSelected}
                        state={state}
                        onSelect={
                          isParticipantLocked || selectMealMutation.isPending
                            ? undefined
                            : () => handleSelectMeal(meal.mealId)
                        }
                      />
                    </Box>
                  );
                })}
              </Lane>
            )}
          </Box>
        </Stack>

        {/* Right: Desktop Selection Summary + Pickup Pass */}
        <Stack gap={4} position={{ lg: 'sticky' }} top={{ lg: 6 }}>
          <Box
            p={5}
            bg="bg.card"
            border="1px solid"
            borderColor={selectedMeal ? 'brand.border' : 'border.subtle'}
            borderRadius="md"
            boxShadow="soft"
          >
            <Text fontSize="xs" color="fg.muted" fontWeight="700" mb={3}>
              SELECTION SUMMARY
            </Text>

            {selectedMeal && serverBreakdown ? (
              <Stack gap={2.5} fontSize="sm">
                <Flex justify="space-between" gap={2}>
                  <Text color="fg.muted">Selected meal</Text>
                  <Text fontWeight="600" textAlign="right">
                    {selectedMeal.name}
                  </Text>
                </Flex>
                <Flex justify="space-between">
                  <Text color="fg.muted">Status</Text>
                  <Badge
                    bg="chip.roleBg"
                    color="chip.roleFg"
                    borderRadius="full"
                    px={2.5}
                    fontSize="2xs"
                  >
                    {participant?.status ?? 'SELECTED'}
                  </Badge>
                </Flex>
                <Flex justify="space-between">
                  <Text color="fg.muted">Meal price</Text>
                  <Text fontWeight="700" fontVariantNumeric="tabular-nums">
                    ₹{serverBreakdown.mealPrice}
                  </Text>
                </Flex>
                <Flex justify="space-between">
                  <Text color="fg.muted">Allowance</Text>
                  <Text fontWeight="700" fontVariantNumeric="tabular-nums">
                    ₹{serverBreakdown.allowance}
                  </Text>
                </Flex>
                <Flex
                  justify="space-between"
                  pt={3}
                  borderTop="1px solid"
                  borderColor="border.subtle"
                  align="baseline"
                >
                  <Text fontWeight="700" color="fg.muted">
                    Total due
                  </Text>
                  <Text
                    fontSize="xl"
                    fontWeight="800"
                    color="fg.default"
                    fontVariantNumeric="tabular-nums"
                  >
                    You pay: ₹{amountDue}
                  </Text>
                </Flex>
                <Text
                  fontSize="xs"
                  fontWeight="600"
                  color={
                    serverBreakdown.isIncluded
                      ? 'status.successFg'
                      : 'status.warningFg'
                  }
                >
                  {serverBreakdown.isIncluded
                    ? 'Included within your allowance.'
                    : `Upgrade: ₹${serverBreakdown.upgradeAmount} above allowance.`}
                </Text>

                {!isParticipantLocked && participant && (
                  <Button
                    mt={2}
                    minH="48px"
                    bg="accent.solid"
                    color="fg.onBrand"
                    _hover={{ bg: 'accent.hover' }}
                    disabled={countdown.closed}
                    onClick={() => setPaymentModalOpen(true)}
                  >
                    Confirm and pay
                  </Button>
                )}

                {participant?.status === 'LOCKED' && !showPickupPass && (
                  <Box
                    mt={2}
                    p={3.5}
                    bg="status.successBg"
                    border="1px solid"
                    borderColor="status.successBorder"
                    borderRadius="md"
                  >
                    <Text
                      fontWeight="700"
                      color="status.successFg"
                      fontSize="sm"
                    >
                      Meal locked
                    </Text>
                    <Text fontSize="xs" color="fg.muted" mt={1}>
                      Your QR pickup pass will appear here once the bulk batch
                      order is placed.
                    </Text>
                  </Box>
                )}
              </Stack>
            ) : (
              <Text color="fg.muted" fontSize="sm">
                Pick a meal from the menu lane to see your server-calculated
                total.
              </Text>
            )}
          </Box>

          {showPickupPass && selectedMeal && (
            <PickupPassCard
              eventId={event.id}
              eventName={event.name}
              mealName={selectedMeal.name}
              pickupWindow={event.config.deliveryTime}
            />
          )}
        </Stack>
      </Grid>

      {/* Mobile sticky bottom pay bar (positioned above 64px bottom nav) */}
      {selectedMeal &&
        serverBreakdown &&
        !isParticipantLocked &&
        participant && (
          <Box
            display={{ base: 'block', lg: 'none' }}
            position="fixed"
            left={0}
            right={0}
            bottom="64px"
            zIndex={35}
            bg="bg.card"
            borderTop="1px solid"
            borderColor="border.subtle"
            boxShadow="soft"
            px={4}
            py={3}
          >
            <Flex align="center" justify="space-between" gap={4}>
              <Box flexShrink={0}>
                <Text fontSize="2xs" color="fg.muted" fontWeight="600">
                  You pay
                </Text>
                <Text
                  fontSize="xl"
                  fontWeight="800"
                  lineHeight="1.1"
                  fontVariantNumeric="tabular-nums"
                  color="fg.default"
                >
                  ₹{amountDue}
                </Text>
              </Box>
              <Button
                flex="1"
                minH="48px"
                bg="accent.solid"
                color="fg.onBrand"
                _hover={{ bg: 'accent.hover' }}
                disabled={countdown.closed}
                onClick={() => setPaymentModalOpen(true)}
              >
                Confirm meal
              </Button>
            </Flex>
          </Box>
        )}

      {participant && selectedMeal && serverBreakdown && (
        <DemoPaymentModal
          open={paymentModalOpen}
          onOpenChange={setPaymentModalOpen}
          eventId={event.id}
          participantId={participant.id}
          mealName={selectedMeal.name}
          amount={serverBreakdown.amountDue}
        />
      )}
    </Box>
  );
}
