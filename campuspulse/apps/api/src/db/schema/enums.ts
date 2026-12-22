import { pgEnum } from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', [
  'ORGANISER',
  'STUDENT',
  'CAPTAIN',
  'VENDOR',
  'PANTRY_MANAGER',
  'ADMIN',
]);

export const eventStatusEnum = pgEnum('event_status', [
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

export const mealSlotEnum = pgEnum('meal_slot', [
  'BREAKFAST',
  'LUNCH',
  'DINNER',
]);

export const quoteStatusEnum = pgEnum('quote_status', [
  'PENDING',
  'COUNTERED',
  'ACCEPTED',
  'REJECTED',
  'EXPIRED',
]);

export const participantStatusEnum = pgEnum('participant_status', [
  'REGISTERED',
  'SELECTED',
  'LOCKED',
  'COLLECTED',
  'CANCELLED',
]);

export const paymentStatusEnum = pgEnum('payment_status', [
  'PENDING',
  'SUCCESS',
  'FAILED',
  'REFUNDED',
]);

export const batchStatusEnum = pgEnum('batch_status', [
  'PENDING',
  'PLACED',
  'IN_TRANSIT',
  'RECEIVED',
  'COMPLETED',
  'CANCELLED',
]);

export const pickupPassStatusEnum = pgEnum('pickup_pass_status', [
  'ACTIVE',
  'USED',
  'REVOKED',
]);

export const rescueEligibilityStatusEnum = pgEnum('rescue_eligibility_status', [
  'PENDING',
  'ELIGIBLE',
  'INELIGIBLE',
  'CLAIMED',
  'DISPOSED',
]);
