import {
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  SimpleGrid,
  Stack,
  Text,
} from '@chakra-ui/react';
import { useState } from 'react';
import {
  CategoryTile,
  DeliveryTimeBadge,
  Lane,
  MealCard,
  OfferBanner,
  OrderTracker,
  PriceTierBadge,
  RestaurantCard,
  SimulatedBadge,
  type OrderTrackStage,
} from '../components/ui';
import { useColorMode } from '../theme/color-mode';

const DEMO_MEALS = [
  {
    id: 'paneer-thali',
    name: 'Paneer Thali',
    description:
      'Shahi paneer, dal tadka, jeera rice, 2 butter rotis, gulab jamun.',
    price: 140,
    isVeg: true,
    allowance: 150,
    state: 'included' as const,
  },
  {
    id: 'masala-dosa',
    name: 'Masala Dosa Combo',
    description: 'Crispy dosa with potato masala, sambar, and coconut chutney.',
    price: 130,
    isVeg: true,
    allowance: 150,
    state: 'available' as const,
  },
  {
    id: 'paneer-biryani',
    name: 'Paneer Biryani Combo',
    description:
      'Smoked dum paneer biryani with mirchi ka salan and burhani raita.',
    price: 170,
    isVeg: true,
    allowance: 150,
    state: 'upgrade' as const,
  },
  {
    id: 'chicken-tikka',
    name: 'Chicken Tikka Bowl',
    description:
      'Char-grilled chicken tikka over spiced pulao with mint yoghurt.',
    price: 180,
    isVeg: false,
    allowance: 150,
    state: 'upgrade' as const,
  },
  {
    id: 'chole-kulche',
    name: 'Chole Kulche Box',
    description: 'Amritsari chole with two stuffed kulchas and pickled onions.',
    price: 125,
    isVeg: true,
    allowance: 150,
    state: 'soldOut' as const,
  },
];

const DEMO_TIERS = [
  { tierLabel: '1–49 locked', pricePerMeal: 160 },
  { tierLabel: '50–99 locked', pricePerMeal: 150 },
  { tierLabel: '100–149 locked', pricePerMeal: 140 },
  { tierLabel: '150 locked', pricePerMeal: 125 },
];

/**
 * Interactive component library showcase at /dev/components rendering all 8
 * reusable UI components in every state across light and dark mode.
 */
export function ComponentsDemoPage() {
  const { colorMode, toggleColorMode } = useColorMode();
  const [selectedMealId, setSelectedMealId] = useState<string>('paneer-thali');
  const [laneNote, setLaneNote] = useState<string | null>(null);
  const [orderStage, setOrderStage] = useState<OrderTrackStage>('PLACED');

  return (
    <Stack gap={10}>
      <Flex
        justify="space-between"
        align={{ base: 'flex-start', lg: 'center' }}
        direction={{ base: 'column', lg: 'row' }}
        gap={4}
      >
        <Box>
          <Heading as="h1" size="xl" color="fg.default">
            CampusPulse UI Components
          </Heading>
          <Text color="fg.muted" fontSize="sm" mt={1}>
            Token-driven component library rendered in{' '}
            <Text as="strong" color="fg.default">
              {colorMode}
            </Text>{' '}
            mode with zero hard-coded hex values.
          </Text>
        </Box>

        <Button onClick={toggleColorMode}>
          Switch to {colorMode === 'dark' ? 'light' : 'dark'} mode
        </Button>
      </Flex>

      {/* 1. DeliveryTimeBadge & 2. PriceTierBadge & 8. SimulatedBadge */}
      <SimpleGrid columns={{ base: 1, lg: 3 }} gap={5}>
        <Box
          bg="bg.card"
          border="1px solid"
          borderColor="border.subtle"
          borderRadius="md"
          p={5}
        >
          <Heading as="h2" size="md" mb={3}>
            1. DeliveryTimeBadge
          </Heading>
          <Stack gap={3} align="flex-start">
            <DeliveryTimeBadge time="8:45 PM" />
            <DeliveryTimeBadge time="8:45 PM" label="Dinner" />
            <DeliveryTimeBadge time="1:15 PM" label="Lunch slot" />
          </Stack>
        </Box>

        <Box
          bg="bg.card"
          border="1px solid"
          borderColor="border.subtle"
          borderRadius="md"
          p={5}
        >
          <Heading as="h2" size="md" mb={3}>
            2. PriceTierBadge
          </Heading>
          <Stack gap={3} align="flex-start">
            <PriceTierBadge
              tierName="Base"
              pricePerMeal={160}
              lockedCount={24}
            />
            <PriceTierBadge
              tierName="Group 50+"
              pricePerMeal={150}
              lockedCount={68}
            />
            <PriceTierBadge
              tierName="HackNight 150"
              pricePerMeal={125}
              lockedCount={150}
            />
          </Stack>
        </Box>

        <Box
          bg="bg.card"
          border="1px solid"
          borderColor="border.subtle"
          borderRadius="md"
          p={5}
        >
          <Heading as="h2" size="md" mb={3}>
            8. SimulatedBadge
          </Heading>
          <Text fontSize="xs" color="fg.muted" mb={3}>
            Muted dashed outline — intentionally distinct from brand-orange
            action buttons:
          </Text>
          <HStack gap={3} flexWrap="wrap" align="center">
            <SimulatedBadge />
            <SimulatedBadge label="SIMULATED PAYMENT" />
            <Button size="sm">Confirm &amp; Pay</Button>
          </HStack>
        </Box>
      </SimpleGrid>

      {/* 3. OfferBanner (single gradient surface on this page) */}
      <Stack gap={3}>
        <Heading as="h2" size="lg">
          3. OfferBanner
        </Heading>
        <OfferBanner
          title="Unlock ₹125 per meal at 150 locked students"
          subtitle="56 more meals to hit the lowest retrospective batch tier for HackNight 2027."
          cta={
            <Button
              size="sm"
              bg="bg.card"
              color="fg.default"
              border="1px solid"
              borderColor="border.subtle"
            >
              Lock my meal
            </Button>
          }
        />
      </Stack>

      {/* Signature Motion: OrderTracker */}
      <Stack gap={3}>
        <Flex
          justify="space-between"
          align={{ base: 'flex-start', lg: 'center' }}
          direction={{ base: 'column', lg: 'row' }}
          gap={2}
        >
          <Heading as="h2" size="lg">
            OrderTracker (bike animation)
          </Heading>
          <HStack gap={2} flexWrap="wrap">
            {(
              [
                'PLACED',
                'IN_TRANSIT',
                'DELIVERED_TO_CAMPUS',
                'RECEIVED',
              ] as const
            ).map((stage) => (
              <Button
                key={stage}
                size="xs"
                variant={orderStage === stage ? 'solid' : 'outline'}
                bg={orderStage === stage ? 'accent.solid' : undefined}
                color={orderStage === stage ? 'fg.onBrand' : 'fg.default'}
                borderColor="border.subtle"
                onClick={() => setOrderStage(stage)}
              >
                {stage.replaceAll('_', ' ')}
              </Button>
            ))}
          </HStack>
        </Flex>
        <OrderTracker status={orderStage} />
      </Stack>

      {/* 4. MealCard */}
      <Stack gap={3}>
        <Box>
          <Heading as="h2" size="lg">
            4. MealCard
          </Heading>
          <Text fontSize="sm" color="fg.muted" mt={0.5}>
            Showing included, available, upgrade, selected (border + check
            badge), veg/non-veg, and sold-out states. Allowance: ₹150.
          </Text>
        </Box>
        <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} gap={4}>
          {DEMO_MEALS.map((meal) => (
            <MealCard
              key={meal.id}
              name={meal.name}
              description={meal.description}
              price={meal.price}
              isVeg={meal.isVeg}
              allowance={meal.allowance}
              state={meal.state}
              selected={selectedMealId === meal.id}
              onSelect={() => setSelectedMealId(meal.id)}
            />
          ))}
        </SimpleGrid>
      </Stack>

      {/* 5. RestaurantCard */}
      <Stack gap={3}>
        <Heading as="h2" size="lg">
          5. RestaurantCard
        </Heading>
        <SimpleGrid columns={{ base: 1, lg: 3 }} gap={5}>
          <RestaurantCard
            name="Spice Courtyard Kitchen"
            rating={4.5}
            deliveryTime="8:45 PM"
            capacity={200}
            packaging="Sealed individual boxes"
            tierPrices={DEMO_TIERS}
            action={<Button size="sm">Approve quote</Button>}
          />
          <RestaurantCard
            name="Dosa District Express"
            rating={4.3}
            deliveryTime="8:30 PM"
            capacity={160}
            packaging="Foil-lined compostable packs"
            tierPrices={[
              { tierLabel: '1–49 locked', pricePerMeal: 150 },
              { tierLabel: '50–99 locked', pricePerMeal: 145 },
              { tierLabel: '100–149 locked', pricePerMeal: 138 },
              { tierLabel: '150 locked', pricePerMeal: 130 },
            ]}
          />
        </SimpleGrid>
      </Stack>

      {/* 6. Lane + 7. CategoryTile */}
      <Stack gap={4}>
        <Lane
          title="6. Lane & 7. CategoryTile"
          onSeeAll={() => setLaneNote('“See all” clicked.')}
        >
          <Box w={{ base: '220px', lg: '260px' }}>
            <CategoryTile
              label="Thali"
              subtitle="Complete dinner plates"
              variant="thali"
              onClick={() => setLaneNote('Selected category: Thali')}
            />
          </Box>
          <Box w={{ base: '220px', lg: '260px' }}>
            <CategoryTile
              label="Dosa"
              subtitle="South Indian combos"
              variant="dosa"
              onClick={() => setLaneNote('Selected category: Dosa')}
            />
          </Box>
          <Box w={{ base: '220px', lg: '260px' }}>
            <CategoryTile
              label="Biryani"
              subtitle="Dum-cooked bowls"
              variant="biryani"
              onClick={() => setLaneNote('Selected category: Biryani')}
            />
          </Box>
          <Box w={{ base: '220px', lg: '260px' }}>
            <CategoryTile
              label="Bowls"
              subtitle="Quick hackathon fuel"
              variant="default"
              onClick={() => setLaneNote('Selected category: Bowls')}
            />
          </Box>
          <Box w={{ base: '220px', lg: '260px' }}>
            <CategoryTile
              label="Snacks"
              subtitle="Late-night rescue packs"
              variant="thali"
              onClick={() => setLaneNote('Selected category: Snacks')}
            />
          </Box>
        </Lane>
        {laneNote && (
          <Text fontSize="xs" color="fg.muted">
            {laneNote}
          </Text>
        )}
      </Stack>
    </Stack>
  );
}
