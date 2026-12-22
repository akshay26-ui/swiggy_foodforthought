import {
  REAL_CAPABILITIES_SUMMARY,
  SIMULATED_INTEGRATIONS_CATALOG,
} from '@campuspulse/shared';
import {
  Box,
  Button,
  CloseButton,
  Dialog,
  Flex,
  Heading,
  Portal,
  SimpleGrid,
  Stack,
  Text,
} from '@chakra-ui/react';
import { SimulatedBadge } from './SimulatedBadge';

export interface HowDemoWorksModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Lists every simulated integration alongside what would be real in production,
 * plus the real backend/platform capabilities running in this MVP.
 */
export function HowDemoWorksModal({
  open,
  onOpenChange,
}: HowDemoWorksModalProps) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(details) => onOpenChange(details.open)}
      size="xl"
      scrollBehavior="inside"
    >
      <Portal>
        <Dialog.Backdrop bg="blackAlpha.700" />
        <Dialog.Positioner>
          <Dialog.Content
            bg="bg.surface"
            color="fg.default"
            border="1px solid"
            borderColor="border.subtle"
            borderRadius="xl"
            maxW="860px"
            w="calc(100vw - 32px)"
          >
            <Dialog.Header
              borderBottom="1px solid"
              borderColor="border.subtle"
              pb={3}
            >
              <Flex align="center" gap={2.5} flexWrap="wrap">
                <Dialog.Title>How this demo works</Dialog.Title>
                <SimulatedBadge />
              </Flex>
              <Dialog.CloseTrigger asChild>
                <CloseButton size="sm" color="fg.muted" />
              </Dialog.CloseTrigger>
            </Dialog.Header>

            <Dialog.Body py={5}>
              <Stack gap={6}>
                <Text fontSize="sm" color="fg.muted">
                  CampusPulse never fakes third-party integrations silently.
                  Every simulated adapter returns{' '}
                  <Text as="span" fontFamily="mono" color="pulse.300">
                    simulated: true
                  </Text>{' '}
                  and a{' '}
                  <Text as="span" fontFamily="mono" color="pulse.300">
                    provider: &quot;SIMULATED_&lt;NAME&gt;&quot;
                  </Text>{' '}
                  flag in API responses, paired with an orange{' '}
                  <strong>SIMULATED</strong> badge in the UI.
                </Text>

                <Box>
                  <Heading size="sm" mb={3}>
                    Simulated integrations vs. production equivalents
                  </Heading>
                  <Stack gap={3}>
                    {SIMULATED_INTEGRATIONS_CATALOG.map((entry) => (
                      <Box
                        key={entry.provider}
                        p={4}
                        bg="bg.elevated"
                        border="1px solid"
                        borderColor="border.subtle"
                        borderRadius="lg"
                      >
                        <Flex
                          justify="space-between"
                          align="center"
                          gap={2}
                          flexWrap="wrap"
                          mb={2}
                        >
                          <Flex align="center" gap={2} flexWrap="wrap">
                            <Text fontWeight="semibold" fontSize="sm">
                              {entry.name}
                            </Text>
                            <SimulatedBadge />
                          </Flex>
                          <Text
                            fontSize="xs"
                            fontFamily="mono"
                            color="pulse.300"
                          >
                            {entry.provider}
                          </Text>
                        </Flex>

                        <Text fontSize="xs" color="fg.muted" mb={2.5}>
                          Used in: {entry.whereUsed}
                        </Text>

                        <SimpleGrid columns={{ base: 1, md: 2 }} gap={3}>
                          <Box
                            p={2.5}
                            bg="rgba(249, 115, 22, 0.08)"
                            border="1px solid"
                            borderColor="rgba(249, 115, 22, 0.3)"
                            borderRadius="md"
                          >
                            <Text
                              fontSize="2xs"
                              fontWeight="bold"
                              color="pulse.300"
                              letterSpacing="0.05em"
                              mb={1}
                            >
                              SIMULATED IN THIS MVP
                            </Text>
                            <Text fontSize="xs" color="fg.default">
                              {entry.simulatedBehavior}
                            </Text>
                          </Box>

                          <Box
                            p={2.5}
                            bg="rgba(16, 185, 129, 0.08)"
                            border="1px solid"
                            borderColor="rgba(16, 185, 129, 0.3)"
                            borderRadius="md"
                          >
                            <Text
                              fontSize="2xs"
                              fontWeight="bold"
                              color="emerald.300"
                              letterSpacing="0.05em"
                              mb={1}
                            >
                              REAL IN PRODUCTION
                            </Text>
                            <Text fontSize="xs" color="fg.default">
                              {entry.productionEquivalent}
                            </Text>
                          </Box>
                        </SimpleGrid>
                      </Box>
                    ))}
                  </Stack>
                </Box>

                <Box
                  p={4}
                  bg="bg.elevated"
                  border="1px solid"
                  borderColor="border.subtle"
                  borderRadius="lg"
                >
                  <Heading size="sm" mb={2}>
                    What is real in this demo
                  </Heading>
                  <Stack
                    as="ul"
                    gap={1.5}
                    pl={4}
                    fontSize="xs"
                    color="fg.muted"
                  >
                    {REAL_CAPABILITIES_SUMMARY.map((item) => (
                      <Box as="li" key={item}>
                        {item}
                      </Box>
                    ))}
                  </Stack>
                </Box>
              </Stack>
            </Dialog.Body>

            <Dialog.Footer
              borderTop="1px solid"
              borderColor="border.subtle"
              pt={3}
            >
              <Button
                size="sm"
                bg="accent.solid"
                color="fg.onBrand"
                _hover={{ bg: 'accent.hover' }}
                onClick={() => onOpenChange(false)}
              >
                Got it
              </Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
