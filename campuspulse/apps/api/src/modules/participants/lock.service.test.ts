import type {
  EventStatus,
  ParticipantStatus,
  PaymentStatus,
} from '@campuspulse/shared';
import { describe, expect, it } from 'vitest';
import { AppError } from '../../utils/errors.js';
import {
  createDomainEventBus,
  type ParticipantLockedEvent,
} from '../../utils/event-bus.js';
import {
  createLockService,
  type LockRepository,
  type LockSnapshot,
} from './lock.service.js';

const EVENT_ID = '11111111-1111-4111-8111-111111111111';
const PARTICIPANT_ID = '22222222-2222-4222-8222-222222222222';
const USER_ID = '33333333-3333-4333-8333-333333333333';
const PAYMENT_ID = '44444444-4444-4444-8444-444444444444';
const ACTOR_ID = '55555555-5555-4555-8555-555555555555';

const FUTURE_DEADLINE = new Date('2030-02-15T13:30:00.000Z');
const NOW = new Date('2027-02-15T10:00:00.000Z');

function createHarness(initial: {
  eventStatus?: EventStatus;
  deadline?: Date;
  participantStatus?: ParticipantStatus;
  paymentStatus?: PaymentStatus;
  existingLockedCount?: number;
}) {
  let participantStatus: ParticipantStatus =
    initial.participantStatus ?? 'SELECTED';
  let lockedCount = initial.existingLockedCount ?? 0;
  const eventStatus: EventStatus = initial.eventStatus ?? 'LOCKING';
  const deadline = initial.deadline ?? FUTURE_DEADLINE;
  const paymentStatus: PaymentStatus = initial.paymentStatus ?? 'PENDING';

  const lockRepository: LockRepository = {
    async runInTransaction(fn) {
      return fn({
        async getSnapshot(
          participantId,
          paymentId,
        ): Promise<LockSnapshot | null> {
          if (participantId !== PARTICIPANT_ID) return null;
          return {
            participant: {
              id: PARTICIPANT_ID,
              eventId: EVENT_ID,
              userId: USER_ID,
              status: participantStatus,
            },
            event: {
              id: EVENT_ID,
              status: eventStatus,
              selectionDeadline: deadline,
            },
            payment: paymentId
              ? {
                  id: paymentId,
                  participantId: PARTICIPANT_ID,
                  status: paymentStatus,
                }
              : null,
            lockedCount,
          };
        },
        async markLocked() {
          participantStatus = 'LOCKED';
          lockedCount += 1;
          return { lockedCount };
        },
      });
    },
  };

  const eventBus = createDomainEventBus();
  const emitted: ParticipantLockedEvent[] = [];
  eventBus.onParticipantLocked((payload) => {
    emitted.push(payload);
  });

  const lockService = createLockService({ lockRepository, eventBus });

  return {
    lockService,
    emitted,
    getState: () => ({ participantStatus, lockedCount }),
  };
}

describe('lock.service', () => {
  it('never locks participant or increments locked count when payment is PENDING', async () => {
    const { lockService, emitted, getState } = createHarness({
      paymentStatus: 'PENDING',
      existingLockedCount: 10,
    });

    const result = await lockService.lockFromPayment(
      {
        participantId: PARTICIPANT_ID,
        paymentId: PAYMENT_ID,
        actorId: ACTOR_ID,
      },
      { now: NOW },
    );

    expect(result.locked).toBe(false);
    expect(result.participantStatus).toBe('SELECTED');
    expect(result.lockedCount).toBe(10);
    expect(getState()).toEqual({
      participantStatus: 'SELECTED',
      lockedCount: 10,
    });
    expect(emitted).toHaveLength(0);
  });

  it('never locks participant or increments locked count when payment is FAILED', async () => {
    const { lockService, emitted, getState } = createHarness({
      paymentStatus: 'FAILED',
      existingLockedCount: 10,
    });

    const result = await lockService.lockFromPayment(
      {
        participantId: PARTICIPANT_ID,
        paymentId: PAYMENT_ID,
        actorId: ACTOR_ID,
      },
      { now: NOW },
    );

    expect(result.locked).toBe(false);
    expect(result.participantStatus).toBe('SELECTED');
    expect(result.lockedCount).toBe(10);
    expect(getState()).toEqual({
      participantStatus: 'SELECTED',
      lockedCount: 10,
    });
    expect(emitted).toHaveLength(0);
  });

  it('locks participant on SUCCESS payment, increments lockedCount, and emits participant.locked', async () => {
    const { lockService, emitted, getState } = createHarness({
      paymentStatus: 'SUCCESS',
      existingLockedCount: 49,
    });

    const result = await lockService.lockFromPayment(
      {
        participantId: PARTICIPANT_ID,
        paymentId: PAYMENT_ID,
        actorId: ACTOR_ID,
      },
      { now: NOW },
    );

    expect(result.locked).toBe(true);
    expect(result.participantStatus).toBe('LOCKED');
    expect(result.lockedCount).toBe(50);
    expect(getState()).toEqual({
      participantStatus: 'LOCKED',
      lockedCount: 50,
    });
    expect(emitted).toEqual([
      {
        eventId: EVENT_ID,
        participantId: PARTICIPANT_ID,
        userId: USER_ID,
        reason: 'PAYMENT_SUCCESS',
        paymentId: PAYMENT_ID,
        lockedCount: 50,
        occurredAt: NOW.toISOString(),
      },
    ]);
  });

  it('locks participant via reserved sponsor entitlement and emits participant.locked', async () => {
    const { lockService, emitted, getState } = createHarness({
      existingLockedCount: 5,
    });

    const result = await lockService.lockFromSponsorEntitlement(
      {
        participantId: PARTICIPANT_ID,
        actorId: ACTOR_ID,
        entitlementRef: 'sponsor-pass-01',
      },
      { now: NOW },
    );

    expect(result.locked).toBe(true);
    expect(result.lockedCount).toBe(6);
    expect(getState().participantStatus).toBe('LOCKED');
    expect(emitted[0]?.reason).toBe('SPONSOR_ENTITLEMENT');
    expect(emitted[0]?.lockedCount).toBe(6);
  });

  it('rejects locking when event is not in LOCKING or deadline has passed', async () => {
    const notLocking = createHarness({
      eventStatus: 'OPEN',
      paymentStatus: 'SUCCESS',
    });
    await expect(
      notLocking.lockService.lockFromPayment(
        {
          participantId: PARTICIPANT_ID,
          paymentId: PAYMENT_ID,
          actorId: ACTOR_ID,
        },
        { now: NOW },
      ),
    ).rejects.toMatchObject({ code: 'EVENT_NOT_LOCKING', statusCode: 409 });
    expect(notLocking.emitted).toHaveLength(0);

    const expired = createHarness({
      eventStatus: 'LOCKING',
      deadline: new Date('2020-01-01T00:00:00.000Z'),
      paymentStatus: 'SUCCESS',
    });
    try {
      await expired.lockService.lockFromPayment(
        {
          participantId: PARTICIPANT_ID,
          paymentId: PAYMENT_ID,
          actorId: ACTOR_ID,
        },
        { now: NOW },
      );
      expect.unreachable('Expected DEADLINE_PASSED');
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(AppError);
      if (error instanceof AppError) {
        expect(error.code).toBe('DEADLINE_PASSED');
        expect(error.statusCode).toBe(409);
      }
    }
    expect(expired.emitted).toHaveLength(0);
  });

  it('is idempotent when participant is already LOCKED', async () => {
    const { lockService, emitted, getState } = createHarness({
      participantStatus: 'LOCKED',
      paymentStatus: 'SUCCESS',
      existingLockedCount: 50,
    });

    const result = await lockService.lockFromPayment(
      {
        participantId: PARTICIPANT_ID,
        paymentId: PAYMENT_ID,
        actorId: ACTOR_ID,
      },
      { now: NOW },
    );

    expect(result.locked).toBe(false);
    expect(result.alreadyLocked).toBe(true);
    expect(result.lockedCount).toBe(50);
    expect(getState().lockedCount).toBe(50);
    expect(emitted).toHaveLength(0);
  });
});
