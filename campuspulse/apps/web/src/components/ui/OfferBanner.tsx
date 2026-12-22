import { Box, Flex, Heading, Text } from '@chakra-ui/react';
import type { ReactNode } from 'react';

export interface OfferBannerProps {
  title: string;
  subtitle?: string;
  cta?: ReactNode;
}

/**
 * Highlight/offer strip using the brand orange-to-yellow gradient token with
 * charcoal foreground text. Reserved for offers and highlights, never body text.
 */
export function OfferBanner({ title, subtitle, cta }: OfferBannerProps) {
  return (
    <Box
      borderRadius="md"
      p={{ base: 4, lg: 5 }}
      boxShadow="soft"
      style={{ backgroundImage: 'var(--cp-offer-gradient)' }}
      color="fg.onBrand"
    >
      <Flex
        align={{ base: 'flex-start', lg: 'center' }}
        justify="space-between"
        direction={{ base: 'column', lg: 'row' }}
        gap={3}
      >
        <Box minW={0}>
          <Heading
            as="h3"
            size="md"
            fontWeight="700"
            letterSpacing="-0.02em"
            color="fg.onBrand"
          >
            {title}
          </Heading>
          {subtitle && (
            <Text fontSize="sm" fontWeight="500" color="fg.onBrand" mt={0.5}>
              {subtitle}
            </Text>
          )}
        </Box>
        {cta && <Box flexShrink={0}>{cta}</Box>}
      </Flex>
    </Box>
  );
}
