import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  SimpleGrid,
  Stack,
  Text,
} from '@chakra-ui/react';
import { useColorMode } from '../theme/color-mode';

/**
 * Theme acceptance page demonstrating Button, Card, Heading, Badge, and
 * bold numeric counter/price styling in light and dark mode with zero
 * hard-coded color literals.
 */
export function ThemePreviewPage() {
  const { colorMode, toggleColorMode } = useColorMode();

  return (
    <Stack gap={6} maxW="4xl" mx="auto">
      <Flex justify="space-between" align="center" gap={4} flexWrap="wrap">
        <Box>
          <Heading as="h1" size="xl">
            Swiggy Design System Preview
          </Heading>
          <Text color="fg.muted" fontSize="sm" mt={1}>
            Active mode: <strong>{colorMode}</strong> — toggles immediately
            without reload.
          </Text>
        </Box>

        <Button onClick={toggleColorMode}>
          Switch to {colorMode === 'dark' ? 'light' : 'dark'} mode
        </Button>
      </Flex>

      <SimpleGrid columns={{ base: 1, md: 2 }} gap={5}>
        <Box
          p={6}
          bg="bg.card"
          border="1px solid"
          borderColor="border.subtle"
          borderRadius="md"
          boxShadow="soft"
        >
          <Flex justify="space-between" align="start" gap={2} mb={3}>
            <Heading as="h2" size="md">
              HackNight 2027 Card
            </Heading>
            <Badge
              bg="status.successBg"
              color="status.successFg"
              border="1px solid"
              borderColor="status.successBorder"
              borderRadius="full"
              px={2.5}
              py={0.5}
            >
              ✓ ACTIVE
            </Badge>
          </Flex>
          <Text color="fg.muted" mb={4}>
            Default button uses brand orange fill with charcoal text (WCAG AA
            5.41:1).
          </Text>
          <Flex align="baseline" gap={3} mb={4}>
            <Text className="cp-numeric-bold" fontSize="3xl" color="fg.default">
              ₹125
            </Text>
            <Text className="cp-numeric-bold" fontSize="lg" color="fg.muted">
              150 / 150 locked
            </Text>
          </Flex>
          <Flex gap={3} flexWrap="wrap">
            <Button>Primary Brand Action</Button>
            <Button variant="outline" borderColor="border.subtle">
              Secondary Action
            </Button>
          </Flex>
        </Box>

        <Box
          p={6}
          bg="bg.card"
          border="1px solid"
          borderColor="border.subtle"
          borderRadius="md"
          boxShadow="soft"
        >
          <Heading as="h2" size="md" mb={3}>
            Semantic Status Badges
          </Heading>
          <Text color="fg.muted" mb={4}>
            All badges use semantic tints from tokens.ts and rounded-full radii.
          </Text>
          <Flex gap={2} flexWrap="wrap">
            <Badge
              bg="status.successBg"
              color="status.successFg"
              border="1px solid"
              borderColor="status.successBorder"
              borderRadius="full"
              px={2.5}
              py={0.5}
            >
              ✓ Success
            </Badge>
            <Badge
              bg="status.dangerBg"
              color="status.dangerFg"
              border="1px solid"
              borderColor="status.dangerBorder"
              borderRadius="full"
              px={2.5}
              py={0.5}
            >
              ✕ Danger
            </Badge>
            <Badge
              bg="status.infoBg"
              color="status.infoFg"
              border="1px solid"
              borderColor="status.infoBorder"
              borderRadius="full"
              px={2.5}
              py={0.5}
            >
              ◎ Info
            </Badge>
            <Badge
              bg="status.warningBg"
              color="status.warningFg"
              border="1px solid"
              borderColor="status.warningBorder"
              borderRadius="full"
              px={2.5}
              py={0.5}
            >
              ▲ Offer / Simulated
            </Badge>
          </Flex>
        </Box>
      </SimpleGrid>
    </Stack>
  );
}
