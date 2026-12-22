import {
  CreateEventRequestSchema,
  type CreateEventRequest,
  type MealSlot,
} from '@campuspulse/shared';
import {
  Badge,
  Box,
  Button,
  Field,
  Flex,
  Grid,
  Heading,
  Input,
  NativeSelect,
  SimpleGrid,
  Stack,
  Switch,
  Text,
} from '@chakra-ui/react';
import {
  Controller,
  useForm,
  useWatch,
  type FieldErrors,
  type Resolver,
} from 'react-hook-form';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { useCreateEventMutation } from '../hooks/useApiQueries';
import { ApiClientError } from '../lib/api-client';

function toIsoDateTime(value: string): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

function getThresholdSummary(values: {
  targetParticipants?: number;
  minThreshold?: number;
  autoOrderEnabled?: boolean;
}): string {
  const target =
    Number.isFinite(values.targetParticipants) &&
    (values.targetParticipants ?? 0) > 0
      ? values.targetParticipants
      : 'target';
  const min =
    Number.isFinite(values.minThreshold) && (values.minThreshold ?? 0) > 0
      ? values.minThreshold
      : 'minimum';

  if (values.autoOrderEnabled) {
    return `Order auto-places at ${target} locked meals. Batch closes at deadline if at least ${min} are locked.`;
  }
  return `Manual organiser approval triggers at ${target} locked meals. Batch closes at deadline if at least ${min} are locked.`;
}

function parseIntField(value: string): number {
  if (value === '') return Number.NaN;
  return Number.parseInt(value, 10);
}

const createEventResolver: Resolver<CreateEventRequest> = async (values) => {
  const normalized: CreateEventRequest = {
    ...values,
    eventDate: toIsoDateTime(values.eventDate),
    selectionDeadline: toIsoDateTime(values.selectionDeadline),
  };
  const result = CreateEventRequestSchema.safeParse(normalized);
  if (result.success) {
    return { values: result.data, errors: {} };
  }

  const fieldErrors: Record<string, { type: string; message: string }> = {};
  const nestedVegNonVeg: Record<string, { type: string; message: string }> = {};

  for (const issue of result.error.issues) {
    const [first, second] = issue.path;
    if (first === 'vegNonvegSplit' && typeof second === 'string') {
      nestedVegNonVeg[second] = {
        type: issue.code,
        message: issue.message,
      };
    } else if (typeof first === 'string' && !fieldErrors[first]) {
      fieldErrors[first] = {
        type: issue.code,
        message: issue.message,
      };
    }
  }

  const errors: FieldErrors<CreateEventRequest> = {
    ...fieldErrors,
    ...(Object.keys(nestedVegNonVeg).length > 0
      ? { vegNonvegSplit: nestedVegNonVeg }
      : {}),
  };

  return { values: {}, errors };
};

export function CreateEventPage() {
  const navigate = useNavigate();
  const createEventMutation = useCreateEventMutation();

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateEventRequest>({
    resolver: createEventResolver,
    defaultValues: {
      name: 'HackNight 2027',
      venue: 'College Auditorium',
      eventDate: '2027-02-15T20:45',
      selectionDeadline: '2027-02-15T19:00',
      mealSlot: 'DINNER',
      deliveryTime: '20:45',
      expectedParticipants: 150,
      targetParticipants: 150,
      minThreshold: 50,
      budgetPerPerson: 150,
      vegNonvegSplit: { veg: 90, nonVeg: 60 },
      sponsorContribution: 0,
      autoOrderEnabled: true,
    },
  });

  const watched = useWatch({ control });
  const target = Number.isFinite(watched.targetParticipants)
    ? (watched.targetParticipants ?? 0)
    : 0;
  const minThreshold = Number.isFinite(watched.minThreshold)
    ? (watched.minThreshold ?? 0)
    : 0;
  const budget = Number.isFinite(watched.budgetPerPerson)
    ? (watched.budgetPerPerson ?? 0)
    : 0;
  const sponsor = Number.isFinite(watched.sponsorContribution)
    ? (watched.sponsorContribution ?? 0)
    : 0;
  const vegCount = Number.isFinite(watched.vegNonvegSplit?.veg)
    ? (watched.vegNonvegSplit?.veg ?? 0)
    : 0;
  const nonVegCount = Number.isFinite(watched.vegNonvegSplit?.nonVeg)
    ? (watched.vegNonvegSplit?.nonVeg ?? 0)
    : 0;
  const thresholdInvalid =
    target > 0 && minThreshold > 0 && target < minThreshold;

  const onSubmit = (data: CreateEventRequest) => {
    createEventMutation.reset();
    createEventMutation.mutate(data, {
      onSuccess: (created) => {
        navigate(`/organiser/events/${created.id}`);
      },
    });
  };

  const serverError =
    createEventMutation.error instanceof ApiClientError
      ? createEventMutation.error.message
      : createEventMutation.error
        ? 'Failed to create event. Please try again.'
        : null;

  return (
    <Box>
      <Flex
        justify="space-between"
        align="center"
        mb={6}
        flexWrap="wrap"
        gap={3}
      >
        <Box>
          <Heading as="h1" size="xl">
            Create Event
          </Heading>
          <Text color="fg.muted" fontSize="sm" mt={1}>
            New events start in DRAFT status. Publish later to generate a share
            link.
          </Text>
        </Box>
        <RouterLink to="/organiser">
          <Button
            size="sm"
            variant="outline"
            borderColor="border.subtle"
            color="fg.default"
          >
            Back to events
          </Button>
        </RouterLink>
      </Flex>

      <Grid
        templateColumns={{ base: '1fr', lg: '2fr 1fr' }}
        gap={6}
        alignItems="start"
      >
        <Box
          p={{ base: 5, md: 8 }}
          bg="bg.surface"
          border="1px solid"
          borderColor="border.subtle"
          borderRadius="xl"
        >
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <Stack gap={5}>
              <Field.Root invalid={Boolean(errors.name)}>
                <Field.Label fontSize="sm">Event Name</Field.Label>
                <Input
                  placeholder="HackNight 2027"
                  bg="bg.elevated"
                  borderColor="border.subtle"
                  {...register('name')}
                />
                {errors.name?.message && (
                  <Field.ErrorText>{errors.name.message}</Field.ErrorText>
                )}
              </Field.Root>

              <SimpleGrid columns={{ base: 1, sm: 2 }} gap={4}>
                <Field.Root invalid={Boolean(errors.eventDate)}>
                  <Field.Label fontSize="sm">Event Date</Field.Label>
                  <Input
                    type="datetime-local"
                    bg="bg.elevated"
                    borderColor="border.subtle"
                    {...register('eventDate')}
                  />
                  {errors.eventDate?.message && (
                    <Field.ErrorText>
                      {errors.eventDate.message}
                    </Field.ErrorText>
                  )}
                </Field.Root>

                <Field.Root invalid={Boolean(errors.venue)}>
                  <Field.Label fontSize="sm">Venue</Field.Label>
                  <Input
                    placeholder="College Auditorium"
                    bg="bg.elevated"
                    borderColor="border.subtle"
                    {...register('venue')}
                  />
                  {errors.venue?.message && (
                    <Field.ErrorText>{errors.venue.message}</Field.ErrorText>
                  )}
                </Field.Root>
              </SimpleGrid>

              <SimpleGrid columns={{ base: 1, sm: 2 }} gap={4}>
                <Field.Root invalid={Boolean(errors.mealSlot)}>
                  <Field.Label fontSize="sm">Meal Slot</Field.Label>
                  <NativeSelect.Root>
                    <NativeSelect.Field
                      bg="bg.elevated"
                      borderColor="border.subtle"
                      {...register('mealSlot')}
                    >
                      {(['BREAKFAST', 'LUNCH', 'DINNER'] as MealSlot[]).map(
                        (slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ),
                      )}
                    </NativeSelect.Field>
                    <NativeSelect.Indicator />
                  </NativeSelect.Root>
                  {errors.mealSlot?.message && (
                    <Field.ErrorText>{errors.mealSlot.message}</Field.ErrorText>
                  )}
                </Field.Root>

                <Field.Root invalid={Boolean(errors.deliveryTime)}>
                  <Field.Label fontSize="sm">
                    Delivery Time (24h HH:mm)
                  </Field.Label>
                  <Input
                    placeholder="20:45"
                    bg="bg.elevated"
                    borderColor="border.subtle"
                    {...register('deliveryTime')}
                  />
                  {errors.deliveryTime?.message && (
                    <Field.ErrorText>
                      {errors.deliveryTime.message}
                    </Field.ErrorText>
                  )}
                </Field.Root>
              </SimpleGrid>

              <SimpleGrid columns={{ base: 1, sm: 3 }} gap={4}>
                <Field.Root invalid={Boolean(errors.expectedParticipants)}>
                  <Field.Label fontSize="sm">Expected Participants</Field.Label>
                  <Input
                    type="number"
                    min={1}
                    bg="bg.elevated"
                    borderColor="border.subtle"
                    {...register('expectedParticipants', {
                      setValueAs: parseIntField,
                    })}
                  />
                  {errors.expectedParticipants?.message && (
                    <Field.ErrorText>
                      {errors.expectedParticipants.message}
                    </Field.ErrorText>
                  )}
                </Field.Root>

                <Field.Root invalid={Boolean(errors.targetParticipants)}>
                  <Field.Label fontSize="sm">Target Participants</Field.Label>
                  <Input
                    type="number"
                    min={1}
                    bg="bg.elevated"
                    borderColor="border.subtle"
                    {...register('targetParticipants', {
                      setValueAs: parseIntField,
                    })}
                  />
                  {errors.targetParticipants?.message && (
                    <Field.ErrorText>
                      {errors.targetParticipants.message}
                    </Field.ErrorText>
                  )}
                </Field.Root>

                <Field.Root invalid={Boolean(errors.minThreshold)}>
                  <Field.Label fontSize="sm">Minimum Threshold</Field.Label>
                  <Input
                    type="number"
                    min={1}
                    bg="bg.elevated"
                    borderColor="border.subtle"
                    {...register('minThreshold', {
                      setValueAs: parseIntField,
                    })}
                  />
                  {errors.minThreshold?.message && (
                    <Field.ErrorText>
                      {errors.minThreshold.message}
                    </Field.ErrorText>
                  )}
                </Field.Root>
              </SimpleGrid>

              <SimpleGrid columns={{ base: 1, sm: 2 }} gap={4}>
                <Field.Root invalid={Boolean(errors.budgetPerPerson)}>
                  <Field.Label fontSize="sm">Per-Person Budget (₹)</Field.Label>
                  <Input
                    type="number"
                    min={1}
                    bg="bg.elevated"
                    borderColor="border.subtle"
                    {...register('budgetPerPerson', {
                      setValueAs: parseIntField,
                    })}
                  />
                  {errors.budgetPerPerson?.message && (
                    <Field.ErrorText>
                      {errors.budgetPerPerson.message}
                    </Field.ErrorText>
                  )}
                </Field.Root>

                <Field.Root invalid={Boolean(errors.selectionDeadline)}>
                  <Field.Label fontSize="sm">Selection Deadline</Field.Label>
                  <Input
                    type="datetime-local"
                    bg="bg.elevated"
                    borderColor="border.subtle"
                    {...register('selectionDeadline')}
                  />
                  {errors.selectionDeadline?.message && (
                    <Field.ErrorText>
                      {errors.selectionDeadline.message}
                    </Field.ErrorText>
                  )}
                </Field.Root>
              </SimpleGrid>

              <SimpleGrid columns={{ base: 1, sm: 3 }} gap={4}>
                <Field.Root invalid={Boolean(errors.vegNonvegSplit?.veg)}>
                  <Field.Label fontSize="sm">Veg Split (meals)</Field.Label>
                  <Input
                    type="number"
                    min={0}
                    bg="bg.elevated"
                    borderColor="border.subtle"
                    {...register('vegNonvegSplit.veg', {
                      setValueAs: parseIntField,
                    })}
                  />
                  {errors.vegNonvegSplit?.veg?.message && (
                    <Field.ErrorText>
                      {errors.vegNonvegSplit.veg.message}
                    </Field.ErrorText>
                  )}
                </Field.Root>

                <Field.Root invalid={Boolean(errors.vegNonvegSplit?.nonVeg)}>
                  <Field.Label fontSize="sm">Non-Veg Split (meals)</Field.Label>
                  <Input
                    type="number"
                    min={0}
                    bg="bg.elevated"
                    borderColor="border.subtle"
                    {...register('vegNonvegSplit.nonVeg', {
                      setValueAs: parseIntField,
                    })}
                  />
                  {errors.vegNonvegSplit?.nonVeg?.message && (
                    <Field.ErrorText>
                      {errors.vegNonvegSplit.nonVeg.message}
                    </Field.ErrorText>
                  )}
                </Field.Root>

                <Field.Root invalid={Boolean(errors.sponsorContribution)}>
                  <Field.Label fontSize="sm">
                    Sponsor Contribution (₹)
                  </Field.Label>
                  <Input
                    type="number"
                    min={0}
                    bg="bg.elevated"
                    borderColor="border.subtle"
                    {...register('sponsorContribution', {
                      setValueAs: parseIntField,
                    })}
                  />
                  {errors.sponsorContribution?.message && (
                    <Field.ErrorText>
                      {errors.sponsorContribution.message}
                    </Field.ErrorText>
                  )}
                </Field.Root>
              </SimpleGrid>

              <Box
                p={4}
                bg="bg.elevated"
                border="1px solid"
                borderColor="border.subtle"
                borderRadius="lg"
              >
                <Controller
                  control={control}
                  name="autoOrderEnabled"
                  render={({ field }) => (
                    <Switch.Root
                      checked={field.value}
                      onCheckedChange={(details) =>
                        field.onChange(details.checked)
                      }
                      colorPalette="orange"
                    >
                      <Switch.HiddenInput />
                      <Switch.Control>
                        <Switch.Thumb />
                      </Switch.Control>
                      <Switch.Label fontSize="sm" fontWeight="medium">
                        Auto-order enabled when target threshold is reached
                      </Switch.Label>
                    </Switch.Root>
                  )}
                />
              </Box>

              {serverError && (
                <Box
                  role="alert"
                  p={3}
                  borderRadius="md"
                  bg="rgba(239, 68, 68, 0.14)"
                  border="1px solid"
                  borderColor="rgba(239, 68, 68, 0.4)"
                >
                  <Text color="red.200" fontSize="sm">
                    {serverError}
                  </Text>
                </Box>
              )}

              <Button
                type="submit"
                bg="accent.solid"
                color="fg.onBrand"
                _hover={{ bg: 'accent.hover' }}
                loading={createEventMutation.isPending}
              >
                Create Event
              </Button>
            </Stack>
          </form>
        </Box>

        {/* Live Threshold & Event Summary Card */}
        <Box
          p={6}
          bg="bg.surface"
          border="1px solid"
          borderColor={
            thresholdInvalid ? 'rgba(251, 191, 36, 0.5)' : 'border.subtle'
          }
          borderRadius="xl"
          position={{ lg: 'sticky' }}
          top={{ lg: 6 }}
        >
          <Flex align="center" justify="space-between" mb={3} gap={2}>
            <Heading size="md">Live summary</Heading>
            <Badge bg="accent.subtle" color="pulse.300" fontSize="2xs">
              DRAFT
            </Badge>
          </Flex>

          <Text fontWeight="semibold" fontSize="lg" mb={1}>
            {watched.name || 'Untitled event'}
          </Text>
          <Text color="fg.muted" fontSize="sm" mb={4}>
            {watched.venue || 'Venue TBD'} · {watched.mealSlot || 'DINNER'} at{' '}
            {watched.deliveryTime || '—'}
          </Text>

          <Box
            p={4}
            bg={thresholdInvalid ? 'rgba(251, 191, 36, 0.12)' : 'accent.subtle'}
            border="1px solid"
            borderColor={
              thresholdInvalid ? 'rgba(251, 191, 36, 0.4)' : 'pulse.700'
            }
            borderRadius="lg"
            mb={5}
          >
            <Text fontSize="xs" fontWeight="semibold" color="pulse.300" mb={1}>
              THRESHOLD RULE
            </Text>
            <Text fontSize="sm" color="fg.default" lineHeight="tall">
              {thresholdInvalid
                ? `Target participants (${target}) cannot be lower than minimum threshold (${minThreshold}).`
                : getThresholdSummary({
                    targetParticipants: watched.targetParticipants,
                    minThreshold: watched.minThreshold,
                    autoOrderEnabled: watched.autoOrderEnabled,
                  })}
            </Text>
          </Box>

          <Stack gap={2.5} fontSize="sm">
            <Flex justify="space-between">
              <Text color="fg.muted">Per-person budget</Text>
              <Text fontWeight="medium">₹{budget}</Text>
            </Flex>
            <Flex justify="space-between">
              <Text color="fg.muted">Sponsor contribution</Text>
              <Text fontWeight="medium">₹{sponsor}</Text>
            </Flex>
            <Flex justify="space-between">
              <Text color="fg.muted">Est. budget pool (target)</Text>
              <Text fontWeight="semibold" color="pulse.300">
                ₹{(target * budget).toLocaleString('en-IN')}
              </Text>
            </Flex>
            <Flex justify="space-between">
              <Text color="fg.muted">Veg / Non-veg split</Text>
              <Text fontWeight="medium">
                {vegCount} veg / {nonVegCount} non-veg
              </Text>
            </Flex>
            <Flex justify="space-between">
              <Text color="fg.muted">Auto-order</Text>
              <Text fontWeight="medium">
                {watched.autoOrderEnabled ? 'Enabled' : 'Manual approval'}
              </Text>
            </Flex>
          </Stack>
        </Box>
      </Grid>
    </Box>
  );
}
