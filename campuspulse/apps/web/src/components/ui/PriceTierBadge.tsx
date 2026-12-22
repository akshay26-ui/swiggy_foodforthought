import { Box, Text } from '@chakra-ui/react';

export interface PriceTierBadgeProps {
  tierName: string;
  pricePerMeal: number;
  lockedCount: number;
}

/**
 * Offer-yellow pill with charcoal text highlighting the active pricing tier.
 * Price uses weight 800 per the bold-statements rule.
 */
export function PriceTierBadge({
  tierName,
  pricePerMeal,
  lockedCount,
}: PriceTierBadgeProps) {
  return (
    <Box
      as="span"
      display="inline-flex"
      alignItems="center"
      gap={2}
      bg="pill.priceBg"
      color="pill.priceFg"
      borderRadius="full"
      px={3}
      py={1}
      fontSize="xs"
      lineHeight="1.2"
      whiteSpace="nowrap"
    >
      <Text as="span" fontWeight="700">
        {tierName}
      </Text>
      <Text
        as="span"
        fontWeight="800"
        fontSize="sm"
        fontVariantNumeric="tabular-nums"
      >
        ₹{pricePerMeal}
      </Text>
      <Text as="span" fontWeight="600" opacity={0.85}>
        {lockedCount} locked
      </Text>
    </Box>
  );
}
