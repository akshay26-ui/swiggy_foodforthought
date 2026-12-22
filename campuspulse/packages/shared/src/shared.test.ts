import { describe, expect, it } from 'vitest';
import {
  ApiErrorSchema,
  BatchStatusSchema,
  CreateEventRequestSchema,
  EventStatusSchema,
  HealthResponseSchema,
  MealSlotSchema,
  NegotiateQuotesResponseSchema,
  ParticipantStatusSchema,
  PaymentStatusSchema,
  PickupPassStatusSchema,
  QuoteStatusSchema,
  RescueEligibilityStatusSchema,
  ScanPickupRequestSchema,
  SimulatePaymentRequestSchema,
  SimulatePaymentResponseSchema,
  SimulationMetaSchema,
  TriggerBatchOrderResponseSchema,
  UserRoleSchema,
} from './index.js';

const SAMPLE_UUID = '11111111-1111-4111-8111-111111111111';
const SAMPLE_UUID_2 = '22222222-2222-4222-8222-222222222222';
const NOW = '2027-02-15T15:15:00.000Z';

describe('@campuspulse/shared enums and schemas', () => {
  it('validates all DB-aligned enums', () => {
    expect(UserRoleSchema.parse('ORGANISER')).toBe('ORGANISER');
    expect(UserRoleSchema.safeParse('UNKNOWN').success).toBe(false);

    expect(EventStatusSchema.parse('THRESHOLD_REACHED')).toBe(
      'THRESHOLD_REACHED',
    );
    expect(MealSlotSchema.parse('DINNER')).toBe('DINNER');
    expect(QuoteStatusSchema.parse('COUNTERED')).toBe('COUNTERED');
    expect(ParticipantStatusSchema.parse('SELECTED')).toBe('SELECTED');
    expect(PaymentStatusSchema.parse('REFUNDED')).toBe('REFUNDED');
    expect(BatchStatusSchema.parse('CANCELLED')).toBe('CANCELLED');
    expect(PickupPassStatusSchema.parse('USED')).toBe('USED');
    expect(RescueEligibilityStatusSchema.parse('DISPOSED')).toBe('DISPOSED');
  });

  it('enforces simulated: true on simulation metadata and simulated responses', () => {
    expect(
      SimulationMetaSchema.safeParse({
        simulated: true,
        integration: 'SWIGGY_ORDER',
        label: 'Simulated Swiggy Order',
      }).success,
    ).toBe(true);

    expect(
      SimulationMetaSchema.safeParse({
        simulated: false,
        integration: 'SWIGGY_ORDER',
        label: 'Fake live',
      }).success,
    ).toBe(false);

    expect(
      NegotiateQuotesResponseSchema.safeParse({
        simulated: false,
        eventId: SAMPLE_UUID,
        quotes: [],
        recommendation: null,
      }).success,
    ).toBe(false);

    expect(
      SimulatePaymentResponseSchema.safeParse({
        simulated: true,
        payment: {
          id: SAMPLE_UUID,
          participantId: SAMPLE_UUID_2,
          amount: 140,
          status: 'SUCCESS',
          idempotencyKey: 'idem-key-12345',
          providerRef: 'sim_pay_1',
          isSimulated: true,
          createdAt: NOW,
        },
        participantStatus: 'LOCKED',
        lockedCount: 50,
        currentTierPrice: 150,
      }).success,
    ).toBe(true);

    expect(
      TriggerBatchOrderResponseSchema.safeParse({
        simulated: true,
        batch: {
          id: SAMPLE_UUID,
          eventId: SAMPLE_UUID_2,
          batchKey: 'hacknight-2027-batch-1',
          lockedCount: 150,
          finalTierPrice: 125,
          status: 'PLACED',
          placedAt: NOW,
        },
        externalOrderRef: 'sim_swiggy_123',
        eventStatus: 'ORDER_PLACED',
      }).success,
    ).toBe(true);
  });

  it('validates event, payment, pickup, health, and error envelope contracts', () => {
    expect(
      HealthResponseSchema.safeParse({
        status: 'ok',
        service: 'campuspulse-api',
        timestamp: NOW,
      }).success,
    ).toBe(true);

    expect(
      ApiErrorSchema.safeParse({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details: [{ path: 'name', message: 'Required' }],
        },
      }).success,
    ).toBe(true);

    expect(
      CreateEventRequestSchema.safeParse({
        name: 'HackNight 2027',
        venue: 'College Auditorium',
        eventDate: NOW,
        budgetPerPerson: 150,
        targetParticipants: 150,
        minThreshold: 50,
        selectionDeadline: '2027-02-15T13:30:00.000Z',
        deliveryTime: '20:45',
        mealSlot: 'DINNER',
      }).success,
    ).toBe(true);

    expect(
      CreateEventRequestSchema.safeParse({
        name: 'Bad Time',
        venue: 'Hall',
        eventDate: NOW,
        budgetPerPerson: 150,
        targetParticipants: 150,
        minThreshold: 50,
        selectionDeadline: NOW,
        deliveryTime: '25:99',
        mealSlot: 'DINNER',
      }).success,
    ).toBe(false);

    expect(
      SimulatePaymentRequestSchema.safeParse({
        participantId: SAMPLE_UUID,
        amount: 140,
        idempotencyKey: 'pay-idem-0001',
      }).success,
    ).toBe(true);

    expect(
      ScanPickupRequestSchema.safeParse({
        eventId: SAMPLE_UUID,
        token: 'opaque-signed-token-value-123456',
      }).success,
    ).toBe(true);
  });
});
