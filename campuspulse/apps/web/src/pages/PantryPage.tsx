import {
  SIMULATED_INSTAMART_BANNER,
  type InstamartCheckoutResponse,
  type PantryBasketItem,
  type PantryItem,
} from '@campuspulse/shared';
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
  Stack,
  Text,
} from '@chakra-ui/react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Package, XCircle } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { io, type Socket } from 'socket.io-client';
import { SimulatedBanner } from '../components/SimulatedBanner';
import { SimulatedBadge } from '../components/ui';
import {
  useInstamartCheckoutMutation,
  usePantryGroupQuery,
  usePantryGroupsQuery,
  usePantrySuggestionsQuery,
  useReconcileSurplusMutation,
} from '../hooks/useApiQueries';
import { useAuth } from '../hooks/useAuth';
import { ApiClientError, getApiBaseUrl } from '../lib/api-client';
import { getStoredToken } from '../lib/auth-storage';
import { queryKeys } from '../lib/query-keys';

export function PantryPage() {
  const { groupId: routeGroupId } = useParams<{ groupId?: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const groupsQuery = usePantryGroupsQuery();
  const groupId = routeGroupId ?? groupsQuery.data?.groups[0]?.id;

  const groupQuery = usePantryGroupQuery(groupId);
  const suggestionsQuery = usePantrySuggestionsQuery(groupId);
  const checkoutMutation = useInstamartCheckoutMutation(groupId ?? '');
  const reconcileMutation = useReconcileSurplusMutation(groupId ?? '');

  const [basket, setBasket] = useState<PantryBasketItem[]>([]);
  const [checkoutResult, setCheckoutResult] =
    useState<InstamartCheckoutResponse | null>(null);
  const [lowStockToast, setLowStockToast] = useState<string | null>(null);

  // Surplus reconciliation form state
  const [surplusName, setSurplusName] = useState('');
  const [surplusQty, setSurplusQty] = useState('1');
  const [surplusUnit, setSurplusUnit] = useState('packets');
  const [isShelfStable, setIsShelfStable] = useState(false);
  const [sealedAndPackaged, setSealedAndPackaged] = useState(false);

  const canManage = user?.role === 'PANTRY_MANAGER' || user?.role === 'ADMIN';

  // Subscribe to real-time pantry:low-stock alerts on /live
  useEffect(() => {
    const token = getStoredToken();
    if (!token || !groupId) return;

    const socket: Socket = io(`${getApiBaseUrl()}/live`, {
      transports: ['websocket', 'polling'],
      auth: { token },
    });

    socket.on(
      'pantry:low-stock',
      (payload: { name?: string; quantity?: number; unit?: string }) => {
        if (payload.name) {
          setLowStockToast(
            `Low stock alert: ${payload.name} (${payload.quantity ?? 0} ${payload.unit ?? ''} left)`,
          );
        }
        void queryClient.invalidateQueries({
          queryKey: queryKeys.pantryGroup(groupId),
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.pantrySuggestions(groupId),
        });
      },
    );

    return () => {
      socket.disconnect();
    };
  }, [groupId, queryClient]);

  const addToBasket = (item: PantryItem, qty = 1) => {
    setCheckoutResult(null);
    setBasket((prev) => {
      const existing = prev.find((b) => b.itemId === item.id);
      if (existing) {
        return prev.map((b) =>
          b.itemId === item.id ? { ...b, quantity: b.quantity + qty } : b,
        );
      }
      return [
        ...prev,
        { itemId: item.id, name: item.name, quantity: qty, unit: item.unit },
      ];
    });
  };

  const applySuggestedBasket = () => {
    const items = suggestionsQuery.data?.items ?? [];
    if (items.length === 0) return;
    setCheckoutResult(null);
    setBasket(items.map((i) => ({ ...i })));
  };

  const handleCheckout = () => {
    if (!groupId || basket.length === 0) return;
    checkoutMutation.mutate(
      { items: basket },
      {
        onSuccess: (res) => {
          setCheckoutResult(res);
          setBasket([]);
        },
      },
    );
  };

  const handleReconcileSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!groupId || !surplusName.trim()) return;
    reconcileMutation.mutate(
      {
        name: surplusName.trim(),
        quantity: Math.max(1, parseInt(surplusQty, 10) || 1),
        unit: surplusUnit.trim() || 'packets',
        reorderPoint: 2,
        isShelfStable,
        sealedAndPackaged,
      },
      {
        onSuccess: () => {
          setSurplusName('');
          setSurplusQty('1');
          setIsShelfStable(false);
          setSealedAndPackaged(false);
        },
      },
    );
  };

  if (groupsQuery.isLoading || groupQuery.isLoading) {
    return (
      <Stack gap={5}>
        <Skeleton height="108px" borderRadius="md" />
        <Grid templateColumns={{ base: '1fr', lg: '2fr 1fr' }} gap={6}>
          <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>
            <Skeleton height="168px" borderRadius="md" />
            <Skeleton height="168px" borderRadius="md" />
            <Skeleton height="168px" borderRadius="md" />
            <Skeleton height="168px" borderRadius="md" />
          </SimpleGrid>
          <Stack gap={4}>
            <Skeleton height="180px" borderRadius="md" />
            <Skeleton height="220px" borderRadius="md" />
          </Stack>
        </Grid>
      </Stack>
    );
  }

  if (groupsQuery.isError || groupQuery.isError) {
    return (
      <Box
        role="alert"
        p={6}
        bg="status.dangerBg"
        border="1px solid"
        borderColor="status.dangerBorder"
        borderRadius="md"
      >
        <Text fontSize="sm" color="status.dangerFg" fontWeight="600" mb={3}>
          Could not load CampusPulse Pantry. Make sure seed data has been run.
        </Text>
        <Button
          size="sm"
          variant="outline"
          borderColor="status.dangerBorder"
          color="status.dangerFg"
          onClick={() => {
            void groupsQuery.refetch();
            void groupQuery.refetch();
          }}
        >
          Retry
        </Button>
      </Box>
    );
  }

  if (!groupsQuery.isLoading && (groupsQuery.data?.groups.length ?? 0) === 0) {
    return (
      <Box
        p={{ base: 6, lg: 10 }}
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
          <Package size={22} aria-hidden="true" />
        </Flex>
        <Heading as="h1" size="md" mb={2}>
          No pantry groups yet
        </Heading>
        <Text color="fg.muted" fontSize="sm" mb={4}>
          Run the database seed script to create the default Hostel Pantry
          group.
        </Text>
        <Button
          size="sm"
          variant="outline"
          borderColor="border.subtle"
          color="fg.default"
          loading={groupsQuery.isFetching}
          onClick={() => void groupsQuery.refetch()}
        >
          Refresh pantry
        </Button>
      </Box>
    );
  }

  if (!groupQuery.data) {
    return (
      <Box
        p={{ base: 6, md: 10 }}
        bg="bg.surface"
        border="1px dashed"
        borderColor="border.subtle"
        borderRadius="xl"
        textAlign="center"
      >
        <Text color="fg.muted" fontSize="sm">
          No pantry details available yet.
        </Text>
      </Box>
    );
  }

  const group = groupQuery.data;
  const suggestions = suggestionsQuery.data?.items ?? [];
  const reconcileError =
    reconcileMutation.error instanceof ApiClientError
      ? reconcileMutation.error.message
      : null;

  return (
    <Box>
      {/* Mandatory Simulated Instamart Banner */}
      <Box mb={6}>
        <SimulatedBanner
          provider="SIMULATED_INSTAMART"
          message={SIMULATED_INSTAMART_BANNER}
        />
      </Box>

      {lowStockToast && (
        <Box
          mb={5}
          p={3}
          bg="rgba(251, 191, 36, 0.14)"
          border="1px solid"
          borderColor="rgba(251, 191, 36, 0.4)"
          borderRadius="lg"
        >
          <Flex justify="space-between" align="center">
            <Text fontSize="xs" fontWeight="semibold" color="status.warningFg">
              {lowStockToast}
            </Text>
            <Button
              size="xs"
              variant="ghost"
              color="status.warningFg"
              onClick={() => setLowStockToast(null)}
            >
              Dismiss
            </Button>
          </Flex>
        </Box>
      )}

      {/* Instamart Mode Deep-Blue Header (distinct from food screens) */}
      <Box
        mb={6}
        p={{ base: 5, lg: 6 }}
        bg="instamart.headerBg"
        color="instamart.headerFg"
        borderRadius="md"
        boxShadow="soft"
      >
        <Flex
          justify="space-between"
          align={{ base: 'flex-start', lg: 'center' }}
          gap={3}
          wrap="wrap"
        >
          <Box>
            <Flex align="center" gap={2} mb={1.5} flexWrap="wrap">
              <Badge
                bg="instamart.primary"
                color="fg.onMedia"
                borderRadius="full"
                px={2.5}
                py={0.5}
                fontSize="2xs"
                fontWeight="700"
                letterSpacing="0.04em"
                textTransform="uppercase"
              >
                Instamart checkout (simulated)
              </Badge>
              <Box bg="bg.card" borderRadius="full" display="inline-flex">
                <SimulatedBadge label="SIMULATED" />
              </Box>
            </Flex>
            <Heading as="h1" size="xl" color="instamart.headerFg">
              {group.name}
            </Heading>
            <Text fontSize="sm" color="instamart.headerFg" opacity={0.9} mt={1}>
              Shared pantry inventory, reorder alerts, and simulated Instamart
              replenishment.
            </Text>
          </Box>
        </Flex>
      </Box>

      <Grid
        templateColumns={{ base: '1fr', lg: '2fr 1fr' }}
        gap={6}
        alignItems="start"
      >
        {/* Left: Shared Inventory Cards + Event Reconciliation */}
        <Stack gap={6}>
          <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>
            {group.items.map((item) => {
              const isOut = item.quantity <= 0;
              const isLow = !isOut && item.lowStock;
              return (
                <Box
                  key={item.id}
                  p={5}
                  bg="bg.card"
                  border="1px solid"
                  borderColor={
                    isOut
                      ? 'status.dangerBorder'
                      : isLow
                        ? 'status.warningBorder'
                        : 'border.subtle'
                  }
                  borderRadius="md"
                  boxShadow="soft"
                >
                  <Flex justify="space-between" align="start" gap={2} mb={2}>
                    <Heading as="h2" size="sm">
                      {item.name}
                    </Heading>
                    {isOut ? (
                      <Badge
                        bg="status.dangerBg"
                        color="status.dangerFg"
                        border="1px solid"
                        borderColor="status.dangerBorder"
                        borderRadius="full"
                        px={2.5}
                        py={0.5}
                        fontSize="2xs"
                        fontWeight="700"
                        display="inline-flex"
                        alignItems="center"
                        gap={1}
                      >
                        <XCircle size={11} aria-hidden="true" />
                        OUT OF STOCK
                      </Badge>
                    ) : isLow ? (
                      <Badge
                        bg="pill.priceBg"
                        color="pill.priceFg"
                        borderRadius="full"
                        px={2.5}
                        py={0.5}
                        fontSize="2xs"
                        fontWeight="700"
                        display="inline-flex"
                        alignItems="center"
                        gap={1}
                      >
                        <AlertTriangle size={11} aria-hidden="true" />
                        LOW STOCK
                      </Badge>
                    ) : (
                      <Badge
                        bg="status.successBg"
                        color="status.successFg"
                        border="1px solid"
                        borderColor="status.successBorder"
                        borderRadius="full"
                        px={2.5}
                        py={0.5}
                        fontSize="2xs"
                        fontWeight="700"
                        display="inline-flex"
                        alignItems="center"
                        gap={1}
                      >
                        <CheckCircle2 size={11} aria-hidden="true" />
                        IN STOCK
                      </Badge>
                    )}
                  </Flex>

                  <Text
                    fontSize="3xl"
                    fontWeight="800"
                    lineHeight="1.1"
                    fontVariantNumeric="tabular-nums"
                    mb={1}
                  >
                    {item.quantity}{' '}
                    <Text
                      as="span"
                      fontSize="sm"
                      fontWeight="500"
                      color="fg.muted"
                    >
                      {item.unit}
                    </Text>
                  </Text>
                  <Text fontSize="xs" color="fg.muted" mb={4}>
                    Reorder point: {item.reorderPoint} {item.unit}
                  </Text>

                  <Button
                    size="sm"
                    width="full"
                    variant="outline"
                    borderColor="instamart.border"
                    color="fg.default"
                    _hover={{ borderColor: 'instamart.accent', bg: 'bg.elevated' }}
                    onClick={() => addToBasket(item, 1)}
                  >
                    Add to basket
                  </Button>
                </Box>
              );
            })}
          </SimpleGrid>

          {/* Event Surplus Reconciliation (Shelf-Stable Only) */}
          {canManage && (
            <Box
              as="form"
              onSubmit={handleReconcileSubmit}
              p={5}
              bg="bg.surface"
              border="1px solid"
              borderColor="border.subtle"
              borderRadius="xl"
            >
              <Heading size="sm" mb={1}>
                Event Reconciliation — Return Shelf-Stable Surplus
              </Heading>
              <Text fontSize="xs" color="fg.muted" mb={4}>
                Add back only shelf-stable surplus items. Confirm packaging is
                sealed before restocking.
              </Text>

              <SimpleGrid columns={{ base: 1, sm: 3 }} gap={3} mb={3}>
                <Field.Root>
                  <Field.Label fontSize="xs">Item name</Field.Label>
                  <Input
                    size="sm"
                    placeholder="e.g., Biscuits"
                    value={surplusName}
                    onChange={(e) => setSurplusName(e.target.value)}
                  />
                </Field.Root>
                <Field.Root>
                  <Field.Label fontSize="xs">Quantity</Field.Label>
                  <Input
                    size="sm"
                    type="number"
                    min={1}
                    value={surplusQty}
                    onChange={(e) => setSurplusQty(e.target.value)}
                  />
                </Field.Root>
                <Field.Root>
                  <Field.Label fontSize="xs">Unit</Field.Label>
                  <Input
                    size="sm"
                    placeholder="packets"
                    value={surplusUnit}
                    onChange={(e) => setSurplusUnit(e.target.value)}
                  />
                </Field.Root>
              </SimpleGrid>

              <Stack gap={2} mb={4}>
                <Checkbox.Root
                  checked={isShelfStable}
                  onCheckedChange={(d) => setIsShelfStable(Boolean(d.checked))}
                >
                  <Checkbox.HiddenInput />
                  <Checkbox.Control />
                  <Checkbox.Label>
                    <Text fontSize="xs">
                      Confirm item is shelf-stable (non-perishable)
                    </Text>
                  </Checkbox.Label>
                </Checkbox.Root>
                <Checkbox.Root
                  checked={sealedAndPackaged}
                  onCheckedChange={(d) =>
                    setSealedAndPackaged(Boolean(d.checked))
                  }
                >
                  <Checkbox.HiddenInput />
                  <Checkbox.Control />
                  <Checkbox.Label>
                    <Text fontSize="xs">
                      Confirm item is sealed and packaged
                    </Text>
                  </Checkbox.Label>
                </Checkbox.Root>
              </Stack>

              {reconcileError && (
                <Text fontSize="xs" color="red.300" mb={3} role="alert">
                  {reconcileError}
                </Text>
              )}

              <Button
                type="submit"
                size="sm"
                bg="instamart.primary"
                color="fg.onMedia"
                _hover={{ bg: 'instamart.primaryHover' }}
                disabled={
                  !surplusName.trim() || !isShelfStable || !sealedAndPackaged
                }
                loading={reconcileMutation.isPending}
              >
                Add shelf-stable surplus to pantry
              </Button>
            </Box>
          )}
        </Stack>

        {/* Right: Suggested Replenishment Basket & Simulated Instamart Checkout */}
        <Stack gap={5}>
          <Box
            p={5}
            bg="bg.surface"
            border="1px solid"
            borderColor="pulse.700"
            borderRadius="xl"
          >
            <Flex justify="space-between" align="center" mb={2} wrap="wrap">
              <Heading size="sm">Suggested replenishment basket</Heading>
              <SimulatedBadge label="AI suggestion (simulated)" />
            </Flex>
            <Text fontSize="xs" color="fg.muted" mb={3}>
              Computed from items at or below their reorder point.
            </Text>

            {suggestions.length === 0 ? (
              <Text fontSize="xs" color="green.300">
                All pantry items are above their reorder points.
              </Text>
            ) : (
              <Stack gap={2} mb={4}>
                {suggestions.map((s) => (
                  <Flex
                    key={s.itemId}
                    justify="space-between"
                    fontSize="sm"
                    p={2}
                    bg="bg.elevated"
                    borderRadius="md"
                  >
                    <Text>{s.name}</Text>
                    <Text fontWeight="semibold" color="pulse.300">
                      +{s.quantity} {s.unit}
                    </Text>
                  </Flex>
                ))}
                <Button
                  size="xs"
                  bg="accent.subtle"
                  color="pulse.300"
                  onClick={applySuggestedBasket}
                >
                  Use suggested basket
                </Button>
              </Stack>
            )}
          </Box>

          {/* Checkout Basket */}
          <Box
            p={5}
            bg="bg.surface"
            border="1px solid"
            borderColor="border.subtle"
            borderRadius="xl"
          >
            <Flex justify="space-between" align="center" mb={2}>
              <Heading size="sm">Instamart Checkout</Heading>
              <SimulatedBadge label="SIMULATED" />
            </Flex>
            <Text fontSize="xs" color="sim.fg" mb={3}>
              {SIMULATED_INSTAMART_BANNER}
            </Text>

            {basket.length === 0 ? (
              <Text fontSize="xs" color="fg.muted" mb={3}>
                Basket is empty. Add items from inventory or use the suggested
                basket.
              </Text>
            ) : (
              <Stack gap={2} mb={4}>
                {basket.map((b) => (
                  <Flex
                    key={b.itemId}
                    justify="space-between"
                    fontSize="sm"
                    p={2}
                    bg="bg.elevated"
                    borderRadius="md"
                  >
                    <Text>{b.name}</Text>
                    <Text fontWeight="semibold">
                      {b.quantity} {b.unit}
                    </Text>
                  </Flex>
                ))}
              </Stack>
            )}

            {canManage && (
              <Button
                size="sm"
                width="full"
                bg="instamart.primary"
                color="fg.onMedia"
                _hover={{ bg: 'instamart.primaryHover' }}
                disabled={basket.length === 0}
                loading={checkoutMutation.isPending}
                onClick={handleCheckout}
              >
                Checkout (Simulated Instamart)
              </Button>
            )}

            {checkoutResult && (
              <Box
                mt={4}
                p={3.5}
                bg="rgba(34, 197, 94, 0.12)"
                border="1px solid"
                borderColor="rgba(34, 197, 94, 0.4)"
                borderRadius="lg"
              >
                <Text fontSize="xs" fontWeight="bold" color="green.200">
                  Simulated confirmation
                </Text>
                <Text fontSize="xs" fontFamily="mono" mt={1}>
                  Cart ID: {checkoutResult.cartId}
                </Text>
                <Text fontSize="xs" color="fg.muted" mt={0.5}>
                  {checkoutResult.message}
                </Text>
              </Box>
            )}
          </Box>
        </Stack>
      </Grid>
    </Box>
  );
}
