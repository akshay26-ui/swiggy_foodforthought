import { Box, Button, Flex, Heading, HStack } from '@chakra-ui/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';

export interface LaneProps {
  title: string;
  seeAllHref?: string;
  seeAllLabel?: string;
  onSeeAll?: () => void;
  children: ReactNode;
}

/**
 * Horizontal scrolling lane with snap-to-start alignment, desktop scroll
 * arrows, and native touch swipe on mobile.
 */
export function Lane({
  title,
  seeAllHref,
  seeAllLabel = 'See all',
  onSeeAll,
  children,
}: LaneProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const scrollByDirection = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.max(260, Math.round(el.clientWidth * 0.8));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  return (
    <Box as="section" aria-label={title} w="100%">
      <Flex align="center" justify="space-between" gap={3} mb={3}>
        <Heading as="h2" size="lg" color="fg.default">
          {title}
        </Heading>

        <HStack gap={2} flexShrink={0}>
          {seeAllHref && (
            <RouterLink
              to={seeAllHref}
              style={{
                fontSize: '0.875rem',
                fontWeight: 600,
                textDecoration: 'underline',
              }}
            >
              <Box as="span" color="fg.link">
                {seeAllLabel}
              </Box>
            </RouterLink>
          )}
          {!seeAllHref && onSeeAll && (
            <Button
              size="xs"
              variant="plain"
              color="fg.link"
              textDecoration="underline"
              onClick={onSeeAll}
            >
              {seeAllLabel}
            </Button>
          )}

          {/* Scroll arrows visible on desktop (>= 900px) only */}
          <HStack gap={1.5} display={{ base: 'none', lg: 'flex' }}>
            <Button
              size="xs"
              variant="outline"
              borderColor="border.subtle"
              borderRadius="full"
              color="fg.default"
              w="32px"
              h="32px"
              minW="32px"
              p={0}
              aria-label={`Scroll ${title} left`}
              onClick={() => scrollByDirection(-1)}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </Button>
            <Button
              size="xs"
              variant="outline"
              borderColor="border.subtle"
              borderRadius="full"
              color="fg.default"
              w="32px"
              h="32px"
              minW="32px"
              p={0}
              aria-label={`Scroll ${title} right`}
              onClick={() => scrollByDirection(1)}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </Button>
          </HStack>
        </HStack>
      </Flex>

      <Box
        ref={scrollerRef}
        display="flex"
        gap={4}
        overflowX="auto"
        pb={2}
        scrollSnapType="x mandatory"
        style={{
          WebkitOverflowScrolling: 'touch',
        }}
        css={{
          '& > *': {
            scrollSnapAlign: 'start',
            flexShrink: 0,
          },
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
