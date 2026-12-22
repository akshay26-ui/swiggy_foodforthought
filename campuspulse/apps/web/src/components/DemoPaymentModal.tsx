import type { DemoPaymentScenario } from '@campuspulse/shared';
import {
  Badge,
  Box,
  Button,
  CloseButton,
  Dialog,
  Flex,
  Heading,
  Portal,
  Spinner,
  Stack,
  Text,
} from '@chakra-ui/react';
import { useEffect, useRef, useState } from 'react';
import {
  useInitiatePaymentMutation,
  usePaymentCallbackMutation,
  usePaymentStatusQuery,
} from '../hooks/useApiQueries';
import { ApiClientError } from '../lib/api-client';
import { SimulatedBadge } from './SimulatedBadge';

type ModalPhase = 'configure' | 'polling' | 'SUCCESS' | 'FAILED' | 'TIMEOUT';

const SCENARIO_OPTIONS: ReadonlyArray<{
  value: DemoPaymentScenario;
  label: string;
  description: string;
}> = [
  {
    value: 'SUCCESS',
    label: 'Success',
    description: 'Simulates webhook confirmation and locks your meal.',
  },
  {
    value: 'FAIL',
    label: 'Failure',
    description: 'Simulates payment failure — nothing charged, meal unlocked.',
  },
  {
    value: 'TIMEOUT',
    label: 'Timeout',
    description: 'Leaves payment PENDING until manually reconciled.',
  },
];

function createAttemptKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `idem-${crypto.randomUUID()}`;
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface DemoPaymentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: string;
  participantId: string;
  mealName: string;
  amount: number;
}

export function DemoPaymentModal({
  open,
  onOpenChange,
  eventId,
  participantId,
  mealName,
  amount,
}: DemoPaymentModalProps) {
  const [scenario, setScenario] = useState<DemoPaymentScenario>('SUCCESS');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    createAttemptKey(),
  );
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [phase, setPhase] = useState<ModalPhase>('configure');
  const [providerRef, setProviderRef] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const callbackTimerRef = useRef<number | null>(null);
  const timeoutTimerRef = useRef<number | null>(null);

  const initiateMutation = useInitiatePaymentMutation();
  const callbackMutation = usePaymentCallbackMutation(eventId);
  const statusQuery = usePaymentStatusQuery(paymentId, phase === 'polling');

  const clearTimers = () => {
    if (callbackTimerRef.current !== null) {
      window.clearTimeout(callbackTimerRef.current);
      callbackTimerRef.current = null;
    }
    if (timeoutTimerRef.current !== null) {
      window.clearTimeout(timeoutTimerRef.current);
      timeoutTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, []);

  // Derive terminal status from polled GET /payments/:id response
  const polledStatus = statusQuery.data?.payment.status;
  const effectivePhase: ModalPhase =
    polledStatus === 'SUCCESS'
      ? 'SUCCESS'
      : polledStatus === 'FAILED'
        ? 'FAILED'
        : phase;

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) {
      clearTimers();
      onOpenChange(false);
    } else {
      onOpenChange(true);
    }
  };

  const handleStartPayment = async () => {
    clearTimers();
    setActionError(null);
    setPhase('polling');

    try {
      const initRes = await initiateMutation.mutateAsync({
        body: { participantId, amount },
        idempotencyKey,
        scenario,
      });

      setPaymentId(initRes.payment.id);
      setProviderRef(initRes.payment.providerRef);

      if (initRes.payment.status === 'SUCCESS') {
        setPhase('SUCCESS');
        return;
      }
      if (initRes.payment.status === 'FAILED') {
        setPhase('FAILED');
        return;
      }

      if (scenario === 'TIMEOUT') {
        timeoutTimerRef.current = window.setTimeout(() => {
          setPhase((current) => (current === 'polling' ? 'TIMEOUT' : current));
        }, 3000);
        return;
      }

      callbackTimerRef.current = window.setTimeout(() => {
        void callbackMutation
          .mutateAsync({
            paymentId: initRes.payment.id,
            outcome: scenario === 'FAIL' ? 'FAILED' : 'SUCCESS',
          })
          .then((cbRes) => {
            if (cbRes.payment.status === 'SUCCESS') {
              setPhase('SUCCESS');
            } else if (cbRes.payment.status === 'FAILED') {
              setPhase('FAILED');
            }
          })
          .catch((error: unknown) => {
            const msg =
              error instanceof ApiClientError
                ? error.message
                : 'Simulated callback failed.';
            setActionError(msg);
            setPhase('FAILED');
          });
      }, 600);
    } catch (error: unknown) {
      const msg =
        error instanceof ApiClientError
          ? error.message
          : 'Could not initiate demo payment.';
      setActionError(msg);
      setPhase('configure');
    }
  };

  const handleRetrySameKey = () => {
    clearTimers();
    setActionError(null);
    setPhase('configure');
  };

  const handleReconcilePending = async () => {
    if (!paymentId) return;
    setActionError(null);
    try {
      const cbRes = await callbackMutation.mutateAsync({
        paymentId,
        outcome: 'SUCCESS',
      });
      if (cbRes.payment.status === 'SUCCESS') {
        setPhase('SUCCESS');
      }
    } catch (error: unknown) {
      setActionError(
        error instanceof ApiClientError
          ? error.message
          : 'Could not reconcile payment.',
      );
    }
  };

  const handleNewAttemptKey = () => {
    clearTimers();
    setIdempotencyKey(createAttemptKey());
    setPaymentId(null);
    setProviderRef(null);
    setActionError(null);
    setPhase('configure');
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(details) => handleClose(details.open)}
      placement="center"
      size="md"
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
          >
            <Dialog.Header>
              <Stack gap={1.5} pr={6}>
                <SimulatedBadge label="SIMULATED PAYMENT" />
                <Dialog.Title fontSize="lg">
                  DEMO PAYMENT — no real money is charged
                </Dialog.Title>
              </Stack>
              <Dialog.CloseTrigger asChild>
                <CloseButton size="sm" />
              </Dialog.CloseTrigger>
            </Dialog.Header>

            <Dialog.Body>
              <Stack gap={4}>
                <Flex
                  justify="space-between"
                  p={3.5}
                  bg="bg.elevated"
                  borderRadius="lg"
                  fontSize="sm"
                >
                  <Box>
                    <Text fontWeight="medium">{mealName}</Text>
                    <Text fontSize="xs" color="fg.muted" fontFamily="mono">
                      Key: {idempotencyKey}
                    </Text>
                  </Box>
                  <Text fontWeight="bold" color="pulse.300" fontSize="lg">
                    ₹{amount}
                  </Text>
                </Flex>

                {effectivePhase === 'configure' && (
                  <Box>
                    <Text
                      fontSize="xs"
                      fontWeight="semibold"
                      color="fg.muted"
                      mb={2}
                    >
                      DEMO SCENARIO (X-Demo-Scenario)
                    </Text>
                    <Stack gap={2}>
                      {SCENARIO_OPTIONS.map((option) => {
                        const active = scenario === option.value;
                        return (
                          <Button
                            key={option.value}
                            type="button"
                            variant="plain"
                            display="block"
                            w="100%"
                            h="auto"
                            whiteSpace="normal"
                            textAlign="left"
                            p={3}
                            borderRadius="lg"
                            bg={active ? 'accent.subtle' : 'bg.elevated'}
                            border="1px solid"
                            borderColor={active ? 'pulse.500' : 'border.subtle'}
                            onClick={() => setScenario(option.value)}
                          >
                            <Flex justify="space-between" align="center">
                              <Text fontSize="sm" fontWeight="semibold">
                                {option.label}
                              </Text>
                              <Badge
                                fontSize="2xs"
                                bg="bg.surface"
                                color={active ? 'pulse.300' : 'fg.muted'}
                              >
                                {option.value}
                              </Badge>
                            </Flex>
                            <Text fontSize="xs" color="fg.muted" mt={0.5}>
                              {option.description}
                            </Text>
                          </Button>
                        );
                      })}
                    </Stack>
                  </Box>
                )}

                {effectivePhase === 'polling' && (
                  <Box
                    p={6}
                    bg="bg.elevated"
                    borderRadius="lg"
                    textAlign="center"
                  >
                    <Spinner color="accent.solid" size="lg" mb={3} />
                    <Text fontWeight="semibold" fontSize="sm">
                      Waiting for simulated payment status...
                    </Text>
                    <Text fontSize="xs" color="fg.muted" mt={1}>
                      Status: {polledStatus ?? 'PENDING'} · Scenario: {scenario}
                    </Text>
                  </Box>
                )}

                {effectivePhase === 'SUCCESS' && (
                  <Stack gap={3}>
                    <Box
                      p={4}
                      bg="rgba(34, 197, 94, 0.14)"
                      border="1px solid"
                      borderColor="rgba(34, 197, 94, 0.4)"
                      borderRadius="lg"
                    >
                      <Heading size="sm" color="green.200" mb={1}>
                        Meal locked
                      </Heading>
                      <Text fontSize="xs" color="green.200">
                        Demo payment succeeded (simulated). Your meal spot is
                        confirmed.
                      </Text>
                      {providerRef && (
                        <Text
                          fontSize="2xs"
                          color="fg.muted"
                          fontFamily="mono"
                          mt={1.5}
                        >
                          Ref: {providerRef}
                        </Text>
                      )}
                    </Box>

                    <Box
                      p={5}
                      bg="bg.elevated"
                      border="1px dashed"
                      borderColor="border.subtle"
                      borderRadius="lg"
                      textAlign="center"
                    >
                      <Text
                        fontSize="xs"
                        fontWeight="semibold"
                        color="pulse.300"
                      >
                        QR PICKUP PASS PLACEHOLDER
                      </Text>
                      <Text fontSize="xs" color="fg.muted" mt={1}>
                        Your unique single-use QR pickup pass will be issued
                        here once the bulk batch order is confirmed.
                      </Text>
                    </Box>
                  </Stack>
                )}

                {effectivePhase === 'FAILED' && (
                  <Box
                    role="alert"
                    p={4}
                    bg="rgba(239, 68, 68, 0.14)"
                    border="1px solid"
                    borderColor="rgba(239, 68, 68, 0.4)"
                    borderRadius="lg"
                  >
                    <Heading size="sm" color="red.200" mb={1}>
                      Payment failed — nothing was charged
                    </Heading>
                    <Text fontSize="xs" color="red.200">
                      Your meal is still unlocked and no real money was charged.
                      You can retry using the same Idempotency-Key.
                    </Text>
                  </Box>
                )}

                {effectivePhase === 'TIMEOUT' && (
                  <Box
                    role="alert"
                    p={4}
                    bg="sim.bg"
                    border="1px solid"
                    borderColor="sim.border"
                    borderRadius="lg"
                  >
                    <Heading size="sm" color="sim.fg" mb={1}>
                      TIMEOUT — still pending reconciliation
                    </Heading>
                    <Text fontSize="xs" color="fg.muted">
                      The simulated provider did not confirm in time. Payment
                      remains PENDING until reconciled.
                    </Text>
                    {providerRef && (
                      <Text
                        fontSize="2xs"
                        color="fg.muted"
                        fontFamily="mono"
                        mt={1.5}
                      >
                        Ref: {providerRef}
                      </Text>
                    )}
                  </Box>
                )}

                {actionError && (
                  <Text role="alert" fontSize="xs" color="red.300">
                    {actionError}
                  </Text>
                )}
              </Stack>
            </Dialog.Body>

            <Dialog.Footer>
              {effectivePhase === 'configure' && (
                <Flex gap={2} width="100%" justify="end">
                  <Button
                    variant="ghost"
                    color="fg.muted"
                    onClick={() => handleClose(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    bg="accent.solid"
                    color="fg.onBrand"
                    _hover={{ bg: 'accent.hover' }}
                    loading={initiateMutation.isPending}
                    onClick={() => void handleStartPayment()}
                  >
                    Pay ₹{amount} (Demo)
                  </Button>
                </Flex>
              )}

              {effectivePhase === 'FAILED' && (
                <Flex gap={2} width="100%" justify="end" flexWrap="wrap">
                  <Button
                    variant="ghost"
                    color="fg.muted"
                    onClick={handleNewAttemptKey}
                  >
                    New key
                  </Button>
                  <Button
                    bg="accent.solid"
                    color="fg.onBrand"
                    _hover={{ bg: 'accent.hover' }}
                    onClick={handleRetrySameKey}
                  >
                    Retry (same Idempotency-Key)
                  </Button>
                </Flex>
              )}

              {effectivePhase === 'TIMEOUT' && (
                <Flex gap={2} width="100%" justify="end" flexWrap="wrap">
                  <Button
                    variant="outline"
                    borderColor="border.subtle"
                    color="fg.default"
                    onClick={() => handleClose(false)}
                  >
                    Close
                  </Button>
                  <Button
                    bg="accent.solid"
                    color="fg.onBrand"
                    _hover={{ bg: 'accent.hover' }}
                    loading={callbackMutation.isPending}
                    onClick={() => void handleReconcilePending()}
                  >
                    Reconcile as Success (Demo)
                  </Button>
                </Flex>
              )}

              {(effectivePhase === 'SUCCESS' ||
                effectivePhase === 'polling') && (
                <Button
                  bg={effectivePhase === 'SUCCESS' ? 'accent.solid' : undefined}
                  color={
                    effectivePhase === 'SUCCESS' ? 'fg.onBrand' : 'fg.default'
                  }
                  variant={effectivePhase === 'SUCCESS' ? 'solid' : 'outline'}
                  borderColor="border.subtle"
                  onClick={() => handleClose(false)}
                >
                  Done
                </Button>
              )}
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
