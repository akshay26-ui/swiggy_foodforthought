import {
  Box,
  Button,
  Flex,
  Heading,
  Input,
  Stack,
  Text,
} from '@chakra-ui/react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { colors } from '../theme/tokens';

export interface ShareLinkQrCardProps {
  shareToken: string;
}

export function ShareLinkQrCard({ shareToken }: ShareLinkQrCardProps) {
  const sharePath = `/student/events/${shareToken}`;
  const shareUrl = `${window.location.origin}${sharePath}`;

  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void QRCode.toDataURL(shareUrl, {
      width: 200,
      margin: 2,
      color: {
        dark: colors.qrDark,
        light: colors.qrLight,
      },
    })
      .then((dataUrl) => {
        if (!cancelled) {
          setQrDataUrl(dataUrl);
          setQrError(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl(null);
          setQrError(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [shareUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Box
      p={6}
      bg="bg.surface"
      border="1px solid"
      borderColor="pulse.700"
      borderRadius="xl"
    >
      <Flex
        gap={6}
        align={{ base: 'stretch', sm: 'center' }}
        direction={{ base: 'column', sm: 'row' }}
      >
        <Box
          p={2.5}
          bg="white"
          borderRadius="lg"
          alignSelf={{ base: 'center', sm: 'flex-start' }}
          flexShrink={0}
          w="160px"
          h="160px"
          display="flex"
          alignItems="center"
          justifyContent="center"
        >
          {qrDataUrl && (
            <img
              src={qrDataUrl}
              alt="Student event share QR code"
              style={{ width: '100%', height: '100%', display: 'block' }}
            />
          )}
          {!qrDataUrl && !qrError && (
            <Text fontSize="xs" color="gray.600">
              Generating QR...
            </Text>
          )}
          {qrError && (
            <Text fontSize="xs" color="red.600" textAlign="center">
              Could not generate QR
            </Text>
          )}
        </Box>

        <Stack gap={3} flex="1" minW={0}>
          <Box>
            <Heading size="md" mb={1}>
              Student share link
            </Heading>
            <Text color="fg.muted" fontSize="sm">
              Share this link or QR code with students so they can open the
              event page and lock meals once the menu is approved.
            </Text>
          </Box>

          <Flex gap={2} flexWrap={{ base: 'wrap', sm: 'nowrap' }}>
            <Input
              readOnly
              value={shareUrl}
              bg="bg.elevated"
              borderColor="border.subtle"
              fontSize="sm"
              aria-label="Student share URL"
              onFocus={(e) => e.currentTarget.select()}
            />
            <Button
              bg="accent.solid"
              color="fg.onBrand"
              _hover={{ bg: 'accent.hover' }}
              flexShrink={0}
              onClick={() => void handleCopy()}
            >
              {copied ? 'Copied!' : 'Copy link'}
            </Button>
          </Flex>

          <Box>
            <RouterLink
              to={sharePath}
              style={{
                color: colors.brand.orange,
                fontSize: '0.875rem',
                textDecoration: 'underline',
              }}
            >
              Open student event page ↗
            </RouterLink>
          </Box>
        </Stack>
      </Flex>
    </Box>
  );
}
