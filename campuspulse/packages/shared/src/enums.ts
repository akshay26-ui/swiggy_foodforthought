import { z } from 'zod';

export const UserRoleSchema = z.enum([
  'ORGANISER',
  'STUDENT',
  'CAPTAIN',
  'VENDOR',
  'PANTRY_MANAGER',
  'ADMIN',
]);

export const EventStatusSchema = z.enum([
  'DRAFT',
  'OPEN',
  'NEGOTIATING',
  'LOCKING',
  'THRESHOLD_REACHED',
  'CLOSED_BELOW_THRESHOLD',
  'CANCELLED',
  'ORDER_PLACED',
  'IN_TRANSIT',
  'RECEIVED',
  'DISTRIBUTING',
  'COMPLETED',
]);

export const MealSlotSchema = z.enum(['BREAKFAST', 'LUNCH', 'DINNER']);

export const QuoteStatusSchema = z.enum([
  'PENDING',
  'COUNTERED',
  'ACCEPTED',
  'REJECTED',
  'EXPIRED',
]);

export const ParticipantStatusSchema = z.enum([
  'REGISTERED',
  'SELECTED',
  'LOCKED',
  'COLLECTED',
  'CANCELLED',
]);

export const PaymentStatusSchema = z.enum([
  'PENDING',
  'SUCCESS',
  'FAILED',
  'REFUNDED',
]);

export const BatchStatusSchema = z.enum([
  'PENDING',
  'PLACED',
  'IN_TRANSIT',
  'RECEIVED',
  'COMPLETED',
  'CANCELLED',
]);

export const PickupPassStatusSchema = z.enum(['ACTIVE', 'USED', 'REVOKED']);

export const RescueEligibilityStatusSchema = z.enum([
  'PENDING',
  'ELIGIBLE',
  'INELIGIBLE',
  'CLAIMED',
  'DISPOSED',
]);

export const SimulatedIntegrationSchema = z.enum([
  'PULSE_AI_BIDS',
  'PAYMENTS',
  'SWIGGY_ORDER',
  'DELIVERY_TRACKING',
  'INSTAMART_CHECKOUT',
  'REFUNDS',
  'NGO_DONATION',
]);
