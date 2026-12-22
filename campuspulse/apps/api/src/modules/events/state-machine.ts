import type { EventStatus } from '@campuspulse/shared';
import { AppError } from '../../utils/errors.js';

export const ALLOWED_EVENT_TRANSITIONS: Readonly<
  Record<EventStatus, readonly EventStatus[]>
> = {
  DRAFT: ['OPEN', 'CANCELLED'],
  OPEN: ['NEGOTIATING', 'CANCELLED'],
  NEGOTIATING: ['LOCKING', 'CANCELLED'],
  LOCKING: ['THRESHOLD_REACHED', 'CLOSED_BELOW_THRESHOLD', 'CANCELLED'],
  THRESHOLD_REACHED: ['ORDER_PLACED', 'CANCELLED'],
  ORDER_PLACED: ['IN_TRANSIT'],
  IN_TRANSIT: ['RECEIVED'],
  RECEIVED: ['DISTRIBUTING'],
  DISTRIBUTING: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  CLOSED_BELOW_THRESHOLD: [],
};

export class InvalidTransitionError extends AppError {
  public readonly from: EventStatus;
  public readonly to: EventStatus;

  constructor(from: EventStatus, to: EventStatus) {
    super(
      409,
      'INVALID_TRANSITION',
      `Invalid event status transition from ${from} to ${to}`,
      {
        from,
        to,
        allowed: ALLOWED_EVENT_TRANSITIONS[from],
      },
    );
    this.name = 'InvalidTransitionError';
    this.from = from;
    this.to = to;
  }
}

export function canTransition(
  current: EventStatus,
  next: EventStatus,
): boolean {
  return ALLOWED_EVENT_TRANSITIONS[current].includes(next);
}

export function transition(
  current: EventStatus,
  next: EventStatus,
): EventStatus {
  if (!canTransition(current, next)) {
    throw new InvalidTransitionError(current, next);
  }
  return next;
}
