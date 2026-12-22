import { Box, Flex, Heading, Stack, Text } from '@chakra-ui/react';
import { Package, Star, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { DeliveryTimeBadge } from './DeliveryTimeBadge';

export interface RestaurantTierPrice {
  tierLabel: string;
  pricePerMeal: number;
}

export interface RestaurantCardProps {
  name: string;
  rating: number;
  ratingLabel?: string;
  deliveryTime: string;
  capacity: number;
  packaging: string;
  tierPrices: RestaurantTierPrice[];
  action?: ReactNode;
}

/**
 * Restaurant quote card featuring a Swiggy-style green rating chip,
 * delivery time badge, capacity/packaging metadata, and compact tier table.
 */
export function RestaurantCard({
  name,
  rating,
  ratingLabel,
  deliveryTime,
  capacity,
  packaging,
  tierPrices,
  action,
}: RestaurantCardProps) {
  return (
    <Box
      bg="bg.card"
      border="1px solid"
      borderColor="border.subtle"
      borderRadius="md"
      p={4}
      boxShadow="soft"
      display="flex"
      flexDirection="column"
      gap={3}
    >
      <Flex justify="space-between" align="flex-start" gap={3}>
        <Box minW={0}>
          <Heading as="h3" size="md" color="fg.default" lineHeight="1.25">
            {name}
          </Heading>
          <Flex align="center" gap={2} mt={2} flexWrap="wrap">
            <Box
              as="span"
              display="inline-flex"
              alignItems="center"
              gap={1}
              bg="rating.bg"
              color="rating.fg"
              borderRadius="full"
              px={2}
              py={0.5}
              fontSize="xs"
              fontWeight="700"
              fontVariantNumeric="tabular-nums"
              aria-label={
                ratingLabel
                  ? `Score ${ratingLabel}`
                  : `Rated ${rating.toFixed(1)} out of 5`
              }
            >
              <Star size={11} fill="currentColor" aria-hidden="true" />
              {ratingLabel ?? rating.toFixed(1)}
            </Box>
            <DeliveryTimeBadge time={deliveryTime} />
          </Flex>
        </Box>
      </Flex>

      <Flex gap={4} flexWrap="wrap" fontSize="xs" color="fg.muted">
        <Flex align="center" gap={1.5}>
          <Users size={13} aria-hidden="true" />
          <Text>
            Capacity:{' '}
            <Text as="span" fontWeight="700" color="fg.default">
              {capacity}
            </Text>
          </Text>
        </Flex>
        <Flex align="center" gap={1.5}>
          <Package size={13} aria-hidden="true" />
          <Text>{packaging}</Text>
        </Flex>
      </Flex>

      {/* Compact tier-price table */}
      <Box
        border="1px solid"
        borderColor="border.subtle"
        borderRadius="md"
        overflow="hidden"
      >
        <Box
          as="table"
          w="100%"
          fontSize="xs"
          style={{ borderCollapse: 'collapse' }}
        >
          <Box as="thead" bg="bg.elevated">
            <Box as="tr">
              <Box
                as="th"
                textAlign="left"
                px={3}
                py={1.5}
                fontWeight="600"
                color="fg.muted"
              >
                Volume tier
              </Box>
              <Box
                as="th"
                textAlign="right"
                px={3}
                py={1.5}
                fontWeight="600"
                color="fg.muted"
              >
                Price / meal
              </Box>
            </Box>
          </Box>
          <Box as="tbody">
            {tierPrices.map((row) => (
              <Box
                as="tr"
                key={row.tierLabel}
                borderTop="1px solid"
                borderColor="border.subtle"
              >
                <Box as="td" px={3} py={1.5} color="fg.default">
                  {row.tierLabel}
                </Box>
                <Box
                  as="td"
                  px={3}
                  py={1.5}
                  textAlign="right"
                  fontWeight="800"
                  color="fg.default"
                  fontVariantNumeric="tabular-nums"
                >
                  ₹{row.pricePerMeal}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>

      {action && <Stack pt={1}>{action}</Stack>}
    </Box>
  );
}
