import { EventStatusSchema, type EventStatus } from '@campuspulse/shared';
import { describe, expect, it } from 'vitest';
import {
  ALLOWED_EVENT_TRANSITIONS,
  canTransition,
  InvalidTransitionError,
  transition,
} from './state-machine.js';

const ALL_STATUSES: readonly EventStatus[] = EventStatusSchema.options;

describe('events state machine', () => {
  it('defines transition rules for every EventStatus value', () => {
    expect(Object.keys(ALLOWED_EVENT_TRANSITIONS).sort()).toEqual(
      [...ALL_STATUSES].sort(),
    );
  });

  it('allows every explicitly configured transition and rejects all others (full matrix)', () => {
    let allowedCount = 0;
    let rejectedCount = 0;

    for (const from of ALL_STATUSES) {
      const allowedTargets = new Set(ALLOWED_EVENT_TRANSITIONS[from]);

      for (const to of ALL_STATUSES) {
        if (allowedTargets.has(to)) {
          allowedCount += 1;
          expect(canTransition(from, to)).toBe(true);
          expect(transition(from, to)).toBe(to);
        } else {
          rejectedCount += 1;
          expect(canTransition(from, to)).toBe(false);
          expect(() => transition(from, to)).toThrowError(
            InvalidTransitionError,
          );

          try {
            transition(from, to);
          } catch (error: unknown) {
            expect(error).toBeInstanceOf(InvalidTransitionError);
            if (error instanceof InvalidTransitionError) {
              expect(error.statusCode).toBe(409);
              expect(error.code).toBe('INVALID_TRANSITION');
              expect(error.from).toBe(from);
              expect(error.to).toBe(to);
            }
          }
        }
      }
    }

    expect(allowedCount).toBe(15);
    expect(rejectedCount).toBe(ALL_STATUSES.length * ALL_STATUSES.length - 15);
  });

  it('supports the full happy path from DRAFT to COMPLETED', () => {
    const path: EventStatus[] = [
      'DRAFT',
      'OPEN',
      'NEGOTIATING',
      'LOCKING',
      'THRESHOLD_REACHED',
      'ORDER_PLACED',
      'IN_TRANSIT',
      'RECEIVED',
      'DISTRIBUTING',
      'COMPLETED',
    ];

    let current = path[0]!;
    for (let i = 1; i < path.length; i += 1) {
      const next = path[i]!;
      current = transition(current, next);
      expect(current).toBe(next);
    }
  });

  it('allows CANCELLED only before ORDER_PLACED', () => {
    const cancellable: EventStatus[] = [
      'DRAFT',
      'OPEN',
      'NEGOTIATING',
      'LOCKING',
      'THRESHOLD_REACHED',
    ];
    for (const status of cancellable) {
      expect(transition(status, 'CANCELLED')).toBe('CANCELLED');
    }

    const nonCancellable: EventStatus[] = [
      'ORDER_PLACED',
      'IN_TRANSIT',
      'RECEIVED',
      'DISTRIBUTING',
      'COMPLETED',
      'CANCELLED',
      'CLOSED_BELOW_THRESHOLD',
    ];
    for (const status of nonCancellable) {
      expect(() => transition(status, 'CANCELLED')).toThrowError(
        InvalidTransitionError,
      );
    }
  });

  it('allows CLOSED_BELOW_THRESHOLD only from LOCKING', () => {
    expect(transition('LOCKING', 'CLOSED_BELOW_THRESHOLD')).toBe(
      'CLOSED_BELOW_THRESHOLD',
    );

    for (const status of ALL_STATUSES) {
      if (status === 'LOCKING') continue;
      expect(() => transition(status, 'CLOSED_BELOW_THRESHOLD')).toThrowError(
        InvalidTransitionError,
      );
    }
  });
});
