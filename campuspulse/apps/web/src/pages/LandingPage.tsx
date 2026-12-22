import {
  Box,
  Button,
  Flex,
  Heading,
  SimpleGrid,
  Stack,
  Text,
} from '@chakra-ui/react';
import { QrCode, ShieldCheck, TrendingDown } from 'lucide-react';
import { Link as RouterLink } from 'react-router-dom';
import { SimulatedBadge } from '../components/ui';

const FEATURES = [
  {
    icon: TrendingDown,
    title: 'Retrospective Group Pricing',
    description:
      'As more students lock meals, every locked participant automatically unlocks the lowest achieved price tier.',
  },
  {
    icon: QrCode,
    title: 'Single-Use QR Handover',
    description:
      'Opaque HMAC-signed pickup passes prevent duplicate scans and give Campus Captains instant arm’s-length verification.',
  },
  {
    icon: ShieldCheck,
    title: 'Rescue Rack & Pantry',
    description:
      'Unclaimed meals go through an explicit safety checklist, and shelf-stable surplus returns cleanly to hostel pantry stock.',
  },
];

/**
 * Marketing landing page (/landing). Uses the single allowed orange-to-yellow
 * gradient hero and pop-art hard shadows (4px 4px 0 charcoal) strictly on
 * hero CTA and feature cards — never on dense app screens.
 */
export function LandingPage() {
  return (
    <Stack gap={10}>
      {/* Single gradient surface on this page: Marketing Hero */}
      <Box
        borderRadius="none"
        p={{ base: 6, lg: 12 }}
        style={{ backgroundImage: 'var(--cp-offer-gradient)' }}
        color="fg.onBrand"
        border="2px solid"
        borderColor="brand.charcoal"
      >
        <Stack gap={4} maxW="2xl">
          <Flex align="center" gap={2} flexWrap="wrap">
            <Box bg="bg.card" borderRadius="full" display="inline-flex">
              <SimulatedBadge label="MVP DEMO · SIMULATED INTEGRATIONS" />
            </Box>
          </Flex>
          <Heading
            as="h1"
            size={{ base: '2xl', lg: '4xl' }}
            fontWeight="700"
            letterSpacing="-0.02em"
            lineHeight="1.05"
            color="fg.onBrand"
          >
            Group food orders built for campus events.
          </Heading>
          <Text
            fontSize={{ base: 'md', lg: 'lg' }}
            fontWeight="500"
            color="fg.onBrand"
          >
            Create an event, run PulseAI vendor quotes, unlock lower tiers as
            students prepay, and hand out meals with single-use QR passes.
          </Text>
          <Flex gap={3} pt={2} flexWrap="wrap">
            <RouterLink to="/login" style={{ textDecoration: 'none' }}>
              <Button
                minH="48px"
                px={7}
                bg="brand.charcoal"
                color="fg.onMedia"
                fontWeight="700"
                border="2px solid"
                borderColor="brand.charcoal"
                style={{ boxShadow: 'var(--cp-shadow-hard)' }}
              >
                Try the live demo
              </Button>
            </RouterLink>
            <RouterLink to="/dev/components" style={{ textDecoration: 'none' }}>
              <Button
                minH="48px"
                px={6}
                bg="bg.card"
                color="fg.default"
                fontWeight="700"
                border="2px solid"
                borderColor="brand.charcoal"
              >
                Explore UI kit
              </Button>
            </RouterLink>
          </Flex>
        </Stack>
      </Box>

      {/* Feature cards with pop-art hard shadow (marketing only) */}
      <SimpleGrid columns={{ base: 1, lg: 3 }} gap={6}>
        {FEATURES.map(({ icon: Icon, title, description }) => (
          <Box
            key={title}
            p={6}
            bg="bg.card"
            border="2px solid"
            borderColor="border.subtle"
            borderRadius="md"
            style={{ boxShadow: 'var(--cp-shadow-hard)' }}
          >
            <Flex
              w="44px"
              h="44px"
              mb={4}
              borderRadius="md"
              bg="chip.roleBg"
              color="chip.roleFg"
              align="center"
              justify="center"
            >
              <Icon size={22} aria-hidden="true" />
            </Flex>
            <Heading as="h2" size="md" mb={2} color="fg.default">
              {title}
            </Heading>
            <Text fontSize="sm" color="fg.muted" lineHeight="1.5">
              {description}
            </Text>
          </Box>
        ))}
      </SimpleGrid>
    </Stack>
  );
}
