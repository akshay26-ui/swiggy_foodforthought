import type {
  MyParticipantResponse,
  RegisterParticipantResponse,
  SelectMealRequest,
  SelectMealResponse,
  UserRole,
} from '@campuspulse/shared';
import { AppError } from '../../utils/errors.js';
import type { EventsRepository } from '../events/events.repository.js';
import { computeMealAllowanceBreakdown } from './allowance.js';
import type {
  ParticipantRecord,
  ParticipantsRepository,
} from './participants.repository.js';

export interface ParticipantsActor {
  id: string;
  role: UserRole;
}

const SELECTION_OPEN_STATUSES = new Set(['OPEN', 'NEGOTIATING', 'LOCKING']);
const MUTABLE_PARTICIPANT_STATUSES = new Set(['REGISTERED', 'SELECTED']);

export interface ParticipantsService {
  register(
    actor: ParticipantsActor,
    eventId: string,
  ): Promise<RegisterParticipantResponse>;
  getMyParticipant(
    actor: ParticipantsActor,
    eventId: string,
  ): Promise<MyParticipantResponse>;
  selectMeal(
    actor: ParticipantsActor,
    idOrEventId: string,
    input: SelectMealRequest,
    options?: { now?: Date },
  ): Promise<SelectMealResponse>;
}

export function createParticipantsService(deps: {
  participantsRepository: ParticipantsRepository;
  eventsRepository: EventsRepository;
}): ParticipantsService {
  return {
    async register(
      actor: ParticipantsActor,
      eventId: string,
    ): Promise<RegisterParticipantResponse> {
      const details = await deps.eventsRepository.findByIdWithDetails(eventId);
      if (!details) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      if (!SELECTION_OPEN_STATUSES.has(details.event.status)) {
        throw new AppError(
          409,
          'EVENT_NOT_OPEN',
          `Event is not accepting registrations in ${details.event.status} status`,
        );
      }

      const participant = await deps.participantsRepository.registerIfMissing(
        eventId,
        actor.id,
      );
      return { participant };
    },

    async getMyParticipant(
      actor: ParticipantsActor,
      eventId: string,
    ): Promise<MyParticipantResponse> {
      const details = await deps.eventsRepository.findByIdWithDetails(eventId);
      if (!details) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      const participant = await deps.participantsRepository.findByEventAndUser(
        eventId,
        actor.id,
      );
      if (!participant) {
        return { participant: null, breakdown: null };
      }

      if (!participant.mealId) {
        return { participant, breakdown: null };
      }

      const meal = await deps.participantsRepository.findApprovedMeal(
        eventId,
        participant.mealId,
      );
      const breakdown = meal
        ? computeMealAllowanceBreakdown(
            meal.price,
            details.config.budgetPerPerson,
          )
        : null;

      return { participant, breakdown };
    },

    async selectMeal(
      actor: ParticipantsActor,
      idOrEventId: string,
      input: SelectMealRequest,
      options?: { now?: Date },
    ): Promise<SelectMealResponse> {
      let participant: ParticipantRecord | null =
        await deps.participantsRepository.findById(idOrEventId);

      if (participant && participant.userId !== actor.id) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'You can only select a meal for your own registration',
        );
      }

      const eventId = participant?.eventId ?? input.eventId ?? idOrEventId;
      const details = await deps.eventsRepository.findByIdWithDetails(eventId);
      if (!details) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      if (!SELECTION_OPEN_STATUSES.has(details.event.status)) {
        throw new AppError(
          409,
          'EVENT_NOT_OPEN',
          `Meal selection is closed while event is in ${details.event.status} status`,
        );
      }

      const now = options?.now ?? new Date();
      if (now.getTime() > details.config.selectionDeadline.getTime()) {
        throw new AppError(
          409,
          'DEADLINE_PASSED',
          'The meal selection deadline has passed',
        );
      }

      const approvedMeal = await deps.participantsRepository.findApprovedMeal(
        eventId,
        input.mealId,
      );
      if (!approvedMeal) {
        throw new AppError(
          400,
          'MEAL_NOT_APPROVED',
          'Selected meal is not on the approved menu for this event',
        );
      }

      if (!participant) {
        participant = await deps.participantsRepository.registerIfMissing(
          eventId,
          actor.id,
        );
      }

      if (!MUTABLE_PARTICIPANT_STATUSES.has(participant.status)) {
        throw new AppError(
          409,
          'INVALID_PARTICIPANT_STATE',
          `Cannot change meal when participant status is ${participant.status}`,
        );
      }

      const updated = await deps.participantsRepository.selectMeal({
        participantId: participant.id,
        eventId,
        userId: actor.id,
        mealId: approvedMeal.mealId,
      });

      const breakdown = computeMealAllowanceBreakdown(
        approvedMeal.price,
        details.config.budgetPerPerson,
      );

      return {
        participant: updated,
        ...breakdown,
      };
    },
  };
}
