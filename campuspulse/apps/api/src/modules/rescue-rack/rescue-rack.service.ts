import {
  RESCUE_RACK_BANNER_TEXT,
  type EvaluateRescueChecklistRequest,
  type GenerateRescueItemsResponse,
  type RescueActionResponse,
  type RescueItemsListResponse,
  type UserRole,
} from '@campuspulse/shared';
import type { RescueRackRepository } from './rescue-rack.repository.js';

export interface RescueRackService {
  listItems(input?: { eventId?: string }): Promise<RescueItemsListResponse>;
  generateForEvent(
    input: { eventId: string; actorId: string | null },
    options?: { now?: Date },
  ): Promise<GenerateRescueItemsResponse>;
  evaluateChecklist(
    input: {
      itemId: string;
      actorId: string;
      actorRole: UserRole;
      checklist: EvaluateRescueChecklistRequest;
    },
    options?: { now?: Date },
  ): Promise<RescueActionResponse>;
  claimItem(
    input: { itemId: string; actorId: string },
    options?: { now?: Date },
  ): Promise<RescueActionResponse>;
  disposeItem(
    input: { itemId: string; actorId: string; reason: string },
    options?: { now?: Date },
  ): Promise<RescueActionResponse>;
}

export function createRescueRackService(deps: {
  repository: RescueRackRepository;
}): RescueRackService {
  return {
    async listItems(input): Promise<RescueItemsListResponse> {
      const items = await deps.repository.listItems(input);
      return {
        simulated: true,
        banner: RESCUE_RACK_BANNER_TEXT,
        items,
      };
    },

    async generateForEvent(
      input,
      options,
    ): Promise<GenerateRescueItemsResponse> {
      const { createdCount, items } = await deps.repository.generateForEvent({
        eventId: input.eventId,
        actorId: input.actorId,
        now: options?.now ?? new Date(),
      });
      return {
        simulated: true,
        banner: RESCUE_RACK_BANNER_TEXT,
        createdCount,
        items,
      };
    },

    async evaluateChecklist(input, options): Promise<RescueActionResponse> {
      const { item, failureReasons } = await deps.repository.evaluateChecklist({
        itemId: input.itemId,
        actorId: input.actorId,
        actorRole: input.actorRole,
        checklist: input.checklist,
        now: options?.now ?? new Date(),
      });
      return {
        simulated: true,
        banner: RESCUE_RACK_BANNER_TEXT,
        item,
        failureReasons,
      };
    },

    async claimItem(input, options): Promise<RescueActionResponse> {
      const item = await deps.repository.claimItem({
        itemId: input.itemId,
        actorId: input.actorId,
        now: options?.now ?? new Date(),
      });
      return {
        simulated: true,
        banner: RESCUE_RACK_BANNER_TEXT,
        item,
      };
    },

    async disposeItem(input, options): Promise<RescueActionResponse> {
      const item = await deps.repository.disposeItem({
        itemId: input.itemId,
        actorId: input.actorId,
        reason: input.reason,
        now: options?.now ?? new Date(),
      });
      return {
        simulated: true,
        banner: RESCUE_RACK_BANNER_TEXT,
        item,
      };
    },
  };
}
