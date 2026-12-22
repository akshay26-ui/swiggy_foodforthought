import {
  DEMO_FAST_FORWARD_LABEL,
  type DemoFastForwardRequest,
  type DemoFastForwardResponse,
  type DemoResetResponse,
  type EventStatus,
  type LiveProgressUpdate,
} from '@campuspulse/shared';
import { SEED_EVENT } from '../../db/seed/data.js';
import type { AutoOrderService } from '../orders/auto-order.service.js';
import { DEFAULT_DEMO_TIERS, getTier } from '../pricing/tiers.js';
import type { DemoRepository } from './demo.repository.js';

export interface DemoService {
  resetDemo(
    actorId: string,
    options?: { now?: Date },
  ): Promise<DemoResetResponse>;
  fastForward(
    actorId: string,
    input: DemoFastForwardRequest,
    options?: { now?: Date },
  ): Promise<DemoFastForwardResponse>;
}

export function createDemoService(deps: {
  repository: DemoRepository;
  autoOrderService?: Pick<AutoOrderService, 'handleParticipantLocked'>;
  onProgressUpdate?: (update: LiveProgressUpdate) => void;
}): DemoService {
  return {
    async resetDemo(actorId, options): Promise<DemoResetResponse> {
      const now = options?.now ?? new Date();
      const result = await deps.repository.resetHackNightEvent({
        actorId,
        now,
      });

      return {
        simulated: true,
        provider: 'SIMULATED_DEMO',
        eventId: result.eventId,
        eventName: result.eventName,
        status: result.status,
        clearedCounts: result.clearedCounts,
        resetAt: now.toISOString(),
        message: `${result.eventName} reset to its seeded DRAFT starting state.`,
      };
    },

    async fastForward(
      actorId,
      input,
      options,
    ): Promise<DemoFastForwardResponse> {
      const now = options?.now ?? new Date();
      const eventId = input.eventId ?? SEED_EVENT.id;

      const repoResult = await deps.repository.fastForwardLockedParticipants({
        eventId,
        targetLockedCount: input.targetLockedCount,
        actorId,
        now,
      });

      const tierInfo = getTier(repoResult.lockedCount, DEFAULT_DEMO_TIERS);

      if (deps.onProgressUpdate) {
        deps.onProgressUpdate({
          eventId: repoResult.eventId,
          locked: repoResult.lockedCount,
          target: repoResult.targetParticipants,
          tier: tierInfo.tierName,
          pricePerMeal: tierInfo.pricePerMeal,
          nextTierAt: tierInfo.nextTierAt,
          nextTierPrice: tierInfo.nextTierPrice,
        });
      }

      let eventStatus: EventStatus = repoResult.eventStatus;
      let batchTriggered = false;
      let batchKey: string | null = null;
      let externalOrderRef: string | null = null;

      if (
        deps.autoOrderService &&
        repoResult.lockedCount >= repoResult.targetParticipants
      ) {
        const orderOutcome =
          await deps.autoOrderService.handleParticipantLocked({
            eventId: repoResult.eventId,
            participantId:
              repoResult.lastLocked?.participantId ?? repoResult.eventId,
            reason: 'PAYMENT_SUCCESS',
            paymentId: repoResult.lastLocked?.paymentId ?? repoResult.eventId,
            userId: repoResult.lastLocked?.userId ?? actorId,
            lockedCount: repoResult.lockedCount,
            occurredAt: now.toISOString(),
          });

        if (orderOutcome) {
          eventStatus = orderOutcome.eventStatus;
          batchTriggered = orderOutcome.triggered;
          batchKey = orderOutcome.batch?.batchKey ?? null;
          externalOrderRef = orderOutcome.externalOrderRef ?? null;
        }
      }

      return {
        simulated: true,
        provider: 'SIMULATED_PAYMENT',
        label: DEMO_FAST_FORWARD_LABEL,
        eventId: repoResult.eventId,
        eventStatus,
        previousLockedCount: repoResult.previousLockedCount,
        addedLockedCount: repoResult.addedLockedCount,
        lockedCount: repoResult.lockedCount,
        tierName: tierInfo.tierName,
        pricePerMeal: tierInfo.pricePerMeal,
        batchTriggered,
        batchKey,
        externalOrderRef,
      };
    },
  };
}
