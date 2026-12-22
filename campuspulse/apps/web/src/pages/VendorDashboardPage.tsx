import { Box, Flex, Heading, Text } from '@chakra-ui/react';
import { SimulatedBadge } from '../components/SimulatedBadge';
import { SimulatedBanner } from '../components/SimulatedBanner';

export function VendorDashboardPage() {
  return (
    <Box
      p={8}
      bg="bg.surface"
      border="1px solid"
      borderColor="border.subtle"
      borderRadius="xl"
    >
      <Flex align="center" gap={3} mb={2} flexWrap="wrap">
        <Heading as="h1" size="xl">
          Vendor / PulseAI Portal
        </Heading>
        <SimulatedBadge label="SIMULATED VENDOR PORTAL" />
      </Flex>
      <Text color="fg.muted" fontSize="sm" mb={4}>
        Simulated RFQ requests, tiered vendor quotes, and accepted bulk orders
        will appear here.
      </Text>
      <SimulatedBanner
        provider="SIMULATED_VENDOR_BIDS"
        message="Vendor portal responses are simulated for the CampusPulse MVP demo — no real restaurants are connected."
      />
    </Box>
  );
}
