import type { ScanPickupResponse } from '@campuspulse/shared';
import {
  Box,
  Button,
  Field,
  Flex,
  Grid,
  Heading,
  Input,
  NativeSelect,
  Stack,
  Text,
} from '@chakra-ui/react';
import { Html5Qrcode } from 'html5-qrcode';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { SimulatedBanner } from '../components/SimulatedBanner';
import { SimulatedBadge } from '../components/ui';
import {
  useCaptainEventsQuery,
  useScanPickupMutation,
} from '../hooks/useApiQueries';
import { ApiClientError } from '../lib/api-client';

type ScanResultState =
  | {
      kind: 'success';
      code: 'COLLECTED';
      message: string;
      mealName: string | null;
      captainId: string;
      scannedAt: string;
      passId: string;
    }
  | {
      kind: 'error';
      code: string;
      message: string;
      priorCaptainId: string | null;
      priorCollectedAt: string | null;
    };

function playScanCue(kind: 'success' | 'error'): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'success') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.25);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, ctx.currentTime);
      osc.frequency.setValueAtTime(180, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.32);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 450);
  } catch {
    // Ignore audio playback errors if blocked by browser autoplay policy
  }
}

export function CaptainScanPage() {
  const scannerId = useId().replace(/:/g, '');
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScannedRef = useRef<{ token: string; at: number } | null>(null);

  const eventsQuery = useCaptainEventsQuery();
  const scanMutation = useScanPickupMutation();

  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [manualToken, setManualToken] = useState<string>('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResultState | null>(null);

  const assignedEvents = eventsQuery.data?.events ?? [];
  const activeEventId =
    selectedEventId && assignedEvents.some((e) => e.eventId === selectedEventId)
      ? selectedEventId
      : (assignedEvents[0]?.eventId ?? '');

  const submitScan = (rawToken: string) => {
    const token = rawToken.trim();
    if (!token || !activeEventId) return;

    scanMutation.mutate(
      { eventId: activeEventId, token },
      {
        onSuccess: (data: ScanPickupResponse) => {
          playScanCue('success');
          setResult({
            kind: 'success',
            code: 'COLLECTED',
            message: 'Meal pickup verified and recorded.',
            mealName: data.mealName,
            captainId: data.record.captainId,
            scannedAt: data.record.scannedAt,
            passId: data.pass.id,
          });
        },
        onError: (err: unknown) => {
          playScanCue('error');
          if (err instanceof ApiClientError) {
            const details =
              err.details && typeof err.details === 'object'
                ? (err.details as {
                    captainId?: unknown;
                    collectedAt?: unknown;
                  })
                : null;
            setResult({
              kind: 'error',
              code: err.code,
              message: err.message,
              priorCaptainId:
                typeof details?.captainId === 'string'
                  ? details.captainId
                  : null,
              priorCollectedAt:
                typeof details?.collectedAt === 'string'
                  ? details.collectedAt
                  : null,
            });
          } else {
            setResult({
              kind: 'error',
              code: 'SCAN_FAILED',
              message: 'Could not verify QR code.',
              priorCaptainId: null,
              priorCollectedAt: null,
            });
          }
        },
      },
    );
  };

  const submitScanRef = useRef(submitScan);
  useEffect(() => {
    submitScanRef.current = submitScan;
  });

  const stopCamera = async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
        instance.clear();
      } catch {
        // Ignore teardown errors if scanner already stopped
      }
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!activeEventId) {
      setCameraError('Select an assigned event before starting the scanner.');
      return;
    }

    try {
      await stopCamera();
      const scanner = new Html5Qrcode(scannerId);
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          const now = Date.now();
          const prev = lastScannedRef.current;
          if (prev && prev.token === decodedText && now - prev.at < 2500) {
            return;
          }
          lastScannedRef.current = { token: decodedText, at: now };
          submitScanRef.current(decodedText);
        },
        () => {
          // Ignore per-frame decode misses
        },
      );
      setCameraActive(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Camera access unavailable. Use the manual token input below.';
      setCameraError(msg);
      setCameraActive(false);
    }
  };

  useEffect(() => {
    return () => {
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance) {
        if (instance.isScanning) {
          void instance
            .stop()
            .then(() => instance.clear())
            .catch(() => {});
        } else {
          try {
            instance.clear();
          } catch {
            // ignore
          }
        }
      }
    };
  }, []);

  const handleManualSubmit = (event: FormEvent) => {
    event.preventDefault();
    submitScan(manualToken);
  };

  return (
    <Box>
      <Box mb={5}>
        <SimulatedBanner
          provider="SIMULATED_DELIVERY"
          message="QR verification and duplicate-scan rejection are real server-side checks; underlying meal deliveries are simulated for this demo."
        />
      </Box>

      <Flex
        justify="space-between"
        align="center"
        mb={6}
        flexWrap="wrap"
        gap={4}
      >
        <Box>
          <Flex align="center" gap={2} mb={1} flexWrap="wrap">
            <Heading as="h1" size="xl">
              QR Pickup Scanner
            </Heading>
            <SimulatedBadge label="SIMULATED PICKUP" />
          </Flex>
          <Text color="fg.muted" fontSize="sm">
            Scan a student&apos;s opaque pickup pass or paste a token manually
            for single-use verification.
          </Text>
        </Box>
        <RouterLink to="/captain">
          <Button
            size="sm"
            variant="outline"
            borderColor="border.subtle"
            color="fg.default"
          >
            Back to Dashboard
          </Button>
        </RouterLink>
      </Flex>

      {/* Event Selector */}
      <Box
        p={4}
        mb={6}
        bg="bg.surface"
        border="1px solid"
        borderColor="border.subtle"
        borderRadius="xl"
      >
        <Field.Root maxW="md">
          <Field.Label fontSize="xs" color="fg.muted">
            Assigned Event
          </Field.Label>
          <NativeSelect.Root size="sm">
            <NativeSelect.Field
              value={activeEventId}
              onChange={(e) => {
                setSelectedEventId(e.target.value);
                setResult(null);
              }}
            >
              {assignedEvents.length === 0 ? (
                <option value="">No assigned events found</option>
              ) : (
                assignedEvents.map((evt) => (
                  <option key={evt.eventId} value={evt.eventId}>
                    {evt.name} ({evt.eventStatus})
                  </option>
                ))
              )}
            </NativeSelect.Field>
            <NativeSelect.Indicator />
          </NativeSelect.Root>
        </Field.Root>
      </Box>

      <Grid
        templateColumns={{ base: '1fr', lg: '1fr 1fr' }}
        gap={6}
        alignItems="start"
      >
        {/* Left: Camera Scanner + Manual Fallback */}
        <Stack gap={5}>
          <Box
            p={5}
            bg="bg.surface"
            border="1px solid"
            borderColor="border.subtle"
            borderRadius="xl"
          >
            <Flex justify="space-between" align="center" mb={3}>
              <Heading size="sm">Camera Scanner</Heading>
              <Button
                minH="48px"
                px={5}
                bg={cameraActive ? 'status.danger' : 'accent.solid'}
                color={cameraActive ? 'fg.onMedia' : 'fg.onBrand'}
                _hover={{ bg: cameraActive ? 'status.danger' : 'accent.hover' }}
                onClick={() =>
                  void (cameraActive ? stopCamera() : startCamera())
                }
                disabled={!activeEventId && !cameraActive}
              >
                {cameraActive ? 'Stop camera' : 'Start camera'}
              </Button>
            </Flex>

            <Box
              id={scannerId}
              minH="240px"
              bg="bg.elevated"
              borderRadius="lg"
              overflow="hidden"
              border="1px dashed"
              borderColor="border.subtle"
              display="flex"
              alignItems="center"
              justifyContent="center"
            />

            {!cameraActive && !cameraError && (
              <Text fontSize="xs" color="fg.muted" mt={2}>
                Click &ldquo;Start camera&rdquo; to scan with your device camera
                via html5-qrcode.
              </Text>
            )}

            {cameraError && (
              <Text fontSize="xs" color="red.300" mt={2} role="alert">
                {cameraError}
              </Text>
            )}
          </Box>

          {/* Manual Token Fallback */}
          <Box
            as="form"
            onSubmit={handleManualSubmit}
            p={5}
            bg="bg.surface"
            border="1px solid"
            borderColor="border.subtle"
            borderRadius="xl"
          >
            <Heading size="sm" mb={1}>
              Manual Token Fallback
            </Heading>
            <Text fontSize="xs" color="fg.muted" mb={3}>
              Paste the signed QR payload (`passId.signature`) if camera access
              is unavailable.
            </Text>
            <Stack gap={3}>
              <Field.Root>
                <Field.Label fontSize="xs">QR Token</Field.Label>
                <Input
                  size="sm"
                  placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx.<hmac>"
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                />
              </Field.Root>
              <Button
                type="submit"
                minH="48px"
                w="full"
                fontSize="md"
                bg="accent.solid"
                color="fg.onBrand"
                _hover={{ bg: 'accent.hover' }}
                disabled={!activeEventId || manualToken.trim().length < 16}
                loading={scanMutation.isPending}
              >
                Verify &amp; Collect
              </Button>
            </Stack>
          </Box>
        </Stack>

        {/* Right: Green / Red Result Panel */}
        <Box role="status" aria-live="polite">
          {!result && (
            <Box
              p={8}
              bg="bg.surface"
              border="1px dashed"
              borderColor="border.subtle"
              borderRadius="xl"
              textAlign="center"
            >
              <Heading size="sm" color="fg.muted" mb={2}>
                Ready to scan
              </Heading>
              <Text fontSize="xs" color="fg.muted">
                Scan results will appear here immediately with an audio cue.
              </Text>
            </Box>
          )}

          {result?.kind === 'success' && (
            <Box
              w="100%"
              p={6}
              bg="status.success"
              color="fg.onMedia"
              borderRadius="md"
              boxShadow="soft"
            >
              <Flex align="center" gap={3} mb={3} flexWrap="wrap">
                <CheckCircle2 size={32} strokeWidth={2.5} aria-hidden="true" />
                <Text
                  fontSize="24px"
                  fontWeight="800"
                  letterSpacing="-0.02em"
                  lineHeight="1.1"
                >
                  200 {result.code}
                </Text>
              </Flex>
              <Heading as="h2" size="lg" color="fg.onMedia" mb={2}>
                {result.mealName ?? 'Meal collected'}
              </Heading>
              <Text fontSize="20px" fontWeight="600" color="fg.onMedia" mb={4}>
                {result.message}
              </Text>
              <Stack
                gap={1.5}
                fontSize="sm"
                color="fg.onMedia"
                p={3}
                bg="blackAlpha.300"
                borderRadius="md"
                mb={5}
              >
                <Flex justify="space-between" gap={2} flexWrap="wrap">
                  <Text>Pass ID</Text>
                  <Text fontFamily="mono">{result.passId}</Text>
                </Flex>
                <Flex justify="space-between" gap={2} flexWrap="wrap">
                  <Text>Captain ID</Text>
                  <Text fontFamily="mono">{result.captainId}</Text>
                </Flex>
                <Flex justify="space-between" gap={2} flexWrap="wrap">
                  <Text>Collected at</Text>
                  <Text>{new Date(result.scannedAt).toLocaleString()}</Text>
                </Flex>
              </Stack>
              <Button
                minH="48px"
                w="full"
                fontSize="md"
                bg="fg.onMedia"
                color="fg.onBrand"
                fontWeight="700"
                onClick={() => {
                  setResult(null);
                  setManualToken('');
                }}
              >
                Scan next
              </Button>
            </Box>
          )}

          {result?.kind === 'error' && (
            <Box
              w="100%"
              p={6}
              bg="status.danger"
              color="fg.onMedia"
              borderRadius="md"
              boxShadow="soft"
            >
              <Flex align="center" gap={3} mb={3} flexWrap="wrap">
                <XCircle size={32} strokeWidth={2.5} aria-hidden="true" />
                <Text
                  fontSize="24px"
                  fontWeight="800"
                  letterSpacing="-0.02em"
                  lineHeight="1.1"
                >
                  {result.code}
                </Text>
              </Flex>
              <Heading as="h2" size="lg" color="fg.onMedia" mb={2}>
                Scan Rejected
              </Heading>
              <Text fontSize="20px" fontWeight="600" color="fg.onMedia" mb={4}>
                {result.message}
              </Text>

              {result.code === 'ALREADY_USED' && (
                <Stack
                  gap={1.5}
                  fontSize="sm"
                  color="fg.onMedia"
                  p={3}
                  mb={5}
                  bg="blackAlpha.300"
                  borderRadius="md"
                >
                  <Flex justify="space-between" gap={2} flexWrap="wrap">
                    <Text>Prior captain ID</Text>
                    <Text fontFamily="mono">
                      {result.priorCaptainId ?? 'Unknown'}
                    </Text>
                  </Flex>
                  <Flex justify="space-between" gap={2} flexWrap="wrap">
                    <Text>Prior collection time</Text>
                    <Text>
                      {result.priorCollectedAt
                        ? new Date(result.priorCollectedAt).toLocaleString()
                        : 'Unknown'}
                    </Text>
                  </Flex>
                </Stack>
              )}

              <Button
                minH="48px"
                w="full"
                fontSize="md"
                bg="fg.onMedia"
                color="fg.onBrand"
                fontWeight="700"
                onClick={() => {
                  setResult(null);
                  setManualToken('');
                }}
              >
                Clear &amp; retry
              </Button>
            </Box>
          )}
        </Box>
      </Grid>
    </Box>
  );
}
