import type { EventAnalyticsResponse, UserRole } from '@campuspulse/shared';
import { AppError } from '../../utils/errors.js';
import type { AnalyticsRepository } from './analytics.repository.js';
import { computeEventAnalytics } from './compute.js';

export interface AnalyticsActor {
  id: string;
  role: UserRole;
}

export interface AnalyticsService {
  getEventAnalytics(
    actor: AnalyticsActor,
    eventId: string,
    options?: { now?: Date },
  ): Promise<EventAnalyticsResponse>;
}

export function createAnalyticsService(deps: {
  repository: AnalyticsRepository;
}): AnalyticsService {
  return {
    async getEventAnalytics(actor, eventId, options) {
      const snapshot = await deps.repository.getEventAnalyticsSnapshot(eventId);
      if (!snapshot) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      if (snapshot.organiserId !== actor.id && actor.role !== 'ADMIN') {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Only the event organiser or an admin can view event analytics',
        );
      }

      return computeEventAnalytics(snapshot, options?.now ?? new Date());
    },
  };
}
