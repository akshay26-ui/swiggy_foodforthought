import type {
  CaptainEventDetailResponse,
  CaptainEventsListResponse,
  CaptainReconciliationResponse,
  CloseShiftResponse,
  MarkBatchReceivedRequest,
  MarkBatchReceivedResponse,
  UserRole,
} from '@campuspulse/shared';
import { AppError } from '../../utils/errors.js';
import type { CaptainRepository } from './captain.repository.js';

export interface CaptainActor {
  id: string;
  role: UserRole;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\n\r]/.test(formulaSafe)
    ? `"${formulaSafe.replace(/"/g, '""')}"`
    : formulaSafe;
}

export interface CaptainService {
  listAssignedEvents(actor: CaptainActor): Promise<CaptainEventsListResponse>;
  getEventDetail(
    actor: CaptainActor,
    eventId: string,
  ): Promise<CaptainEventDetailResponse>;
  markBatchReceived(
    actor: CaptainActor,
    eventId: string,
    body: MarkBatchReceivedRequest,
    options?: { now?: Date },
  ): Promise<MarkBatchReceivedResponse>;
  getReconciliation(
    actor: CaptainActor,
    eventId: string,
  ): Promise<CaptainReconciliationResponse>;
  closeShift(
    actor: CaptainActor,
    eventId: string,
    options?: { now?: Date },
  ): Promise<CloseShiftResponse>;
  exportManifestAndPickupsCsv(
    actor: CaptainActor,
    eventId: string,
  ): Promise<{ filename: string; csv: string }>;
}

export function createCaptainService(deps: {
  repository: CaptainRepository;
}): CaptainService {
  return {
    async listAssignedEvents(
      actor: CaptainActor,
    ): Promise<CaptainEventsListResponse> {
      const events = await deps.repository.listAssignedEvents({
        captainId: actor.id,
        isAdmin: actor.role === 'ADMIN',
      });
      return { events };
    },

    async getEventDetail(
      actor: CaptainActor,
      eventId: string,
    ): Promise<CaptainEventDetailResponse> {
      const detail = await deps.repository.getEventDetail({
        eventId,
        captainId: actor.id,
        isAdmin: actor.role === 'ADMIN',
      });
      if (!detail) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }
      return detail;
    },

    markBatchReceived(
      actor: CaptainActor,
      eventId: string,
      body: MarkBatchReceivedRequest,
      options?: { now?: Date },
    ): Promise<MarkBatchReceivedResponse> {
      return deps.repository.markBatchReceivedTransaction({
        eventId,
        captainId: actor.id,
        isAdmin: actor.role === 'ADMIN',
        body,
        now: options?.now ?? new Date(),
      });
    },

    async getReconciliation(
      actor: CaptainActor,
      eventId: string,
    ): Promise<CaptainReconciliationResponse> {
      const rec = await deps.repository.getReconciliation({
        eventId,
        captainId: actor.id,
        isAdmin: actor.role === 'ADMIN',
      });
      if (!rec) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }
      return rec;
    },

    closeShift(
      actor: CaptainActor,
      eventId: string,
      options?: { now?: Date },
    ): Promise<CloseShiftResponse> {
      return deps.repository.closeShiftTransaction({
        eventId,
        captainId: actor.id,
        isAdmin: actor.role === 'ADMIN',
        now: options?.now ?? new Date(),
      });
    },

    async exportManifestAndPickupsCsv(
      actor: CaptainActor,
      eventId: string,
    ): Promise<{ filename: string; csv: string }> {
      const data = await deps.repository.getManifestAndPickupsExport({
        eventId,
        captainId: actor.id,
        isAdmin: actor.role === 'ADMIN',
      });
      if (!data) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      const lines: string[] = [
        'section,meal_name,diet,ordered_qty,collected_qty,unclaimed_qty,participant_status,captain_id,collected_at',
      ];

      for (const item of data.manifest) {
        lines.push(
          [
            'MANIFEST',
            item.mealName,
            item.isVeg ? 'VEG' : 'NON-VEG',
            item.orderedCount,
            item.collectedCount,
            Math.max(0, item.orderedCount - item.collectedCount),
            '',
            '',
            '',
          ]
            .map(escapeCsvCell)
            .join(','),
        );
      }

      for (const row of data.pickups) {
        lines.push(
          [
            'PICKUP',
            row.mealName,
            row.isVeg ? 'VEG' : 'NON-VEG',
            '',
            '',
            '',
            row.participantStatus,
            row.captainId ?? '',
            row.collectedAt ?? '',
          ]
            .map(escapeCsvCell)
            .join(','),
        );
      }

      const slug = data.eventName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

      return {
        filename: `${slug || eventId}-manifest-pickups.csv`,
        csv: lines.join('\n'),
      };
    },
  };
}
