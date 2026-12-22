import type { BatchStatus } from '@campuspulse/shared';
import { AppError } from '../../utils/errors.js';

export const ALLOWED_BATCH_TRANSITIONS: Readonly<
  Record<BatchStatus, readonly BatchStatus[]>
> = {
  PENDING: ['PLACED', 'CANCELLED'],
  PLACED: ['IN_TRANSIT', 'CANCELLED'],
  IN_TRANSIT: ['RECEIVED', 'CANCELLED'],
  RECEIVED: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

export class InvalidBatchTransitionError extends AppError {
  public readonly from: BatchStatus;
  public readonly to: BatchStatus;

  constructor(from: BatchStatus, to: BatchStatus) {
    super(
      409,
      'INVALID_BATCH_TRANSITION',
      `Invalid batch status transition from ${from} to ${to}`,
      {
        from,
        to,
        allowed: ALLOWED_BATCH_TRANSITIONS[from],
      },
    );
    this.name = 'InvalidBatchTransitionError';
    this.from = from;
    this.to = to;
  }
}

export function transitionBatch(
  current: BatchStatus,
  next: BatchStatus,
): BatchStatus {
  if (!ALLOWED_BATCH_TRANSITIONS[current].includes(next)) {
    throw new InvalidBatchTransitionError(current, next);
  }
  return next;
}
