import { EventEmitter } from 'node:events';

export const PARTICIPANT_LOCKED_EVENT = 'participant.locked' as const;

export type ParticipantLockReason = 'PAYMENT_SUCCESS' | 'SPONSOR_ENTITLEMENT';

export interface ParticipantLockedEvent {
  eventId: string;
  participantId: string;
  userId: string;
  reason: ParticipantLockReason;
  paymentId?: string;
  lockedCount: number;
  occurredAt: string;
}

export type ParticipantLockedListener = (
  payload: ParticipantLockedEvent,
) => void | Promise<void>;

export interface DomainEventBus {
  emitParticipantLocked(payload: ParticipantLockedEvent): void;
  onParticipantLocked(listener: ParticipantLockedListener): () => void;
}

export function createDomainEventBus(): DomainEventBus {
  const emitter = new EventEmitter();

  return {
    emitParticipantLocked(payload: ParticipantLockedEvent): void {
      emitter.emit(PARTICIPANT_LOCKED_EVENT, payload);
    },
    onParticipantLocked(listener: ParticipantLockedListener): () => void {
      emitter.on(PARTICIPANT_LOCKED_EVENT, listener);
      return () => {
        emitter.off(PARTICIPANT_LOCKED_EVENT, listener);
      };
    },
  };
}
