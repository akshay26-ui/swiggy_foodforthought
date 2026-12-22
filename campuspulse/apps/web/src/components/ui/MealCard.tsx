import { Badge, Box, chakra, Flex, Heading, Text } from '@chakra-ui/react';
import { Check, UtensilsCrossed } from 'lucide-react';

export type MealCardState = 'available' | 'included' | 'upgrade' | 'soldOut';

export interface MealCardProps {
  name: string;
  description: string;
  price: number;
  isVeg: boolean;
  allowance: number;
  selected?: boolean;
  state: MealCardState;
  imageUrl?: string;
  onSelect?: () => void;
}

/**
 * Reusable meal selection card with 4:3 image placeholder, accessible
 * veg/non-veg indicator (shape + color + label), allowance pricing line,
 * and non-color-only selected state (2px orange border + check icon).
 */
export function MealCard({
  name,
  description,
  price,
  isVeg,
  allowance,
  selected = false,
  state,
  imageUrl,
  onSelect,
}: MealCardProps) {
  const isSoldOut = state === 'soldOut';
  const isIncluded = !isSoldOut && price <= allowance;
  const upgradeAmount = Math.max(0, price - allowance);
  const vegColor = isVeg ? 'status.success' : 'status.danger';
  const vegTextColor = isVeg ? 'status.successFg' : 'status.dangerFg';
  const isInteractive = Boolean(onSelect) && !isSoldOut;

  const sharedProps = {
    textAlign: 'left' as const,
    w: '100%',
    bg: 'bg.card',
    border: selected ? '2px solid' : '1px solid',
    borderColor: selected ? 'accent.solid' : 'border.subtle',
    borderRadius: 'md',
    p: 3,
    opacity: isSoldOut ? 0.72 : 1,
    cursor: isInteractive ? 'pointer' : 'default',
    transition: 'box-shadow 150ms ease, transform 150ms ease',
    _hover: isSoldOut
      ? undefined
      : {
          boxShadow: 'soft',
          transform: 'translateY(-2px)',
        },
    _focusVisible: {
      outline: '2px solid',
      outlineColor: 'accent.solid',
      outlineOffset: '2px',
    },
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 3,
  };

  const inner = (
    <>
      {/* 4:3 Image Placeholder Area */}
      <Box
        position="relative"
        w="100%"
        aspectRatio={4 / 3}
        borderRadius="md"
        overflow="hidden"
        bg="meal.placeholderBg"
        display="flex"
        alignItems="center"
        justifyContent="center"
      >
        {imageUrl ? (
          <chakra.img
            src={imageUrl}
            alt={name}
            w="100%"
            h="100%"
            objectFit="cover"
          />
        ) : (
          <Box
            color="fg.muted"
            display="flex"
            flexDirection="column"
            alignItems="center"
            gap={1}
          >
            <UtensilsCrossed size={24} aria-hidden="true" />
            <Text fontSize="2xs" fontWeight="600">
              {isVeg ? 'Veg Meal' : 'Non-Veg Meal'}
            </Text>
          </Box>
        )}

        {selected && (
          <Badge
            position="absolute"
            top={2}
            right={2}
            bg="accent.solid"
            color="fg.onBrand"
            borderRadius="full"
            px={2.5}
            py={0.5}
            fontSize="2xs"
            fontWeight="700"
            display="inline-flex"
            alignItems="center"
            gap={1}
          >
            <Check size={12} strokeWidth={3} aria-hidden="true" />
            Selected
          </Badge>
        )}

        {isSoldOut && (
          <Badge
            position="absolute"
            top={2}
            left={2}
            bg="status.neutralBg"
            color="status.neutralFg"
            border="1px solid"
            borderColor="status.neutralBorder"
            borderRadius="full"
            px={2.5}
            py={0.5}
            fontSize="2xs"
            fontWeight="700"
          >
            Sold out
          </Badge>
        )}
      </Box>

      {/* Veg / Non-Veg indicator (square outline + filled dot + text label) */}
      <Flex align="center" justify="space-between" gap={2}>
        <Flex align="center" gap={1.5}>
          <Flex
            w="14px"
            h="14px"
            border="1.5px solid"
            borderColor={vegColor}
            borderRadius="2px"
            align="center"
            justify="center"
            flexShrink={0}
            aria-hidden="true"
          >
            <Box w="6px" h="6px" borderRadius="full" bg={vegColor} />
          </Flex>
          <Text fontSize="xs" fontWeight="600" color={vegTextColor}>
            {isVeg ? 'Veg' : 'Non-Veg'}
          </Text>
        </Flex>

        <Text
          fontSize="sm"
          fontWeight="800"
          color="fg.default"
          fontVariantNumeric="tabular-nums"
        >
          ₹{price}
        </Text>
      </Flex>

      {/* Title & Description */}
      <Box flex="1">
        <Heading as="h3" size="sm" color="fg.default" mb={1}>
          {name}
        </Heading>
        <Text fontSize="xs" color="fg.muted" lineHeight="1.4" lineClamp={2}>
          {description}
        </Text>
      </Box>

      {/* Price / Allowance Line */}
      <Flex
        align="center"
        justify="space-between"
        gap={2}
        pt={1}
        borderTop="1px solid"
        borderColor="border.subtle"
      >
        {isSoldOut ? (
          <Text fontSize="xs" fontWeight="700" color="fg.muted">
            Sold out
          </Text>
        ) : isIncluded ? (
          <Text fontSize="xs" fontWeight="700" color="status.successFg">
            Included
          </Text>
        ) : (
          <Badge
            bg="pill.priceBg"
            color="pill.priceFg"
            borderRadius="full"
            px={2.5}
            py={0.5}
            fontSize="xs"
            fontWeight="700"
          >
            Upgrade{' '}
            <Text as="span" fontWeight="800" fontVariantNumeric="tabular-nums">
              ₹{upgradeAmount}
            </Text>
          </Badge>
        )}

        <Text fontSize="2xs" color="fg.muted" fontWeight="500">
          {selected
            ? 'Tap to keep'
            : isSoldOut
              ? 'Unavailable'
              : state === 'available'
                ? 'Available'
                : ''}
        </Text>
      </Flex>
    </>
  );

  if (isInteractive) {
    return (
      <chakra.button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        {...sharedProps}
      >
        {inner}
      </chakra.button>
    );
  }

  return (
    <Box
      as="article"
      aria-disabled={isSoldOut ? true : undefined}
      {...sharedProps}
    >
      {inner}
    </Box>
  );
}
