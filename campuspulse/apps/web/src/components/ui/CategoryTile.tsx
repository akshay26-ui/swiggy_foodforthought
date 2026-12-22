import { Box, chakra, Text } from '@chakra-ui/react';
import { Link as RouterLink } from 'react-router-dom';

export type CategoryGradientVariant = 'thali' | 'dosa' | 'biryani' | 'default';

export interface CategoryTileProps {
  label: string;
  imageUrl?: string;
  subtitle?: string;
  variant?: CategoryGradientVariant;
  href?: string;
  onClick?: () => void;
}

const VARIANT_BG_VAR: Record<CategoryGradientVariant, string> = {
  thali: 'var(--cp-cat-thali)',
  dosa: 'var(--cp-cat-dosa)',
  biryani: 'var(--cp-cat-biryani)',
  default: 'var(--cp-cat-default)',
};

/**
 * Rounded-md meal category tile with image/token backdrop, dark bottom
 * gradient overlay, and bold white label text.
 */
export function CategoryTile({
  label,
  imageUrl,
  subtitle,
  variant = 'default',
  href,
  onClick,
}: CategoryTileProps) {
  const tileContent = (
    <Box
      position="relative"
      w="100%"
      aspectRatio={4 / 3}
      borderRadius="md"
      overflow="hidden"
      style={{
        backgroundImage: VARIANT_BG_VAR[variant],
      }}
      boxShadow="soft"
    >
      {imageUrl && (
        <chakra.img
          src={imageUrl}
          alt={label}
          position="absolute"
          inset={0}
          w="100%"
          h="100%"
          objectFit="cover"
        />
      )}

      {/* Dark bottom gradient overlay ensuring legible white text */}
      <Box
        position="absolute"
        inset={0}
        style={{ backgroundImage: 'var(--cp-category-overlay)' }}
        aria-hidden="true"
      />

      <Box position="absolute" bottom={0} left={0} right={0} p={3.5}>
        <Text
          fontSize="md"
          fontWeight="700"
          letterSpacing="-0.02em"
          color="fg.onMedia"
          lineHeight="1.2"
        >
          {label}
        </Text>
        {subtitle && (
          <Text fontSize="xs" color="fg.onMedia" opacity={0.9} mt={0.5}>
            {subtitle}
          </Text>
        )}
      </Box>
    </Box>
  );

  if (href) {
    return (
      <RouterLink
        to={href}
        style={{
          display: 'block',
          textDecoration: 'none',
          borderRadius: '8px',
        }}
      >
        {tileContent}
      </RouterLink>
    );
  }

  if (onClick) {
    return (
      <chakra.button
        type="button"
        onClick={onClick}
        w="100%"
        p={0}
        border="0"
        bg="transparent"
        textAlign="left"
        cursor="pointer"
        borderRadius="md"
        _focusVisible={{
          outline: '2px solid',
          outlineColor: 'accent.solid',
          outlineOffset: '2px',
        }}
      >
        {tileContent}
      </chakra.button>
    );
  }

  return tileContent;
}
