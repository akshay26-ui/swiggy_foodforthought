import type { MyPassResponse, PickupPass } from '@campuspulse/shared';
import { AppError } from '../../utils/errors.js';
import type {
  EnrichedPickupPass,
  PassesRepository,
  PickupPassRecord,
} from './passes.repository.js';
import {
  generatePassToken,
  generateQrDataUrl,
  hashPassToken,
  signQrPayload,
} from './token.js';

function toPickupPassDto(record: PickupPassRecord): PickupPass {
  return {
    id: record.id,
    participantId: record.participantId,
    eventId: record.eventId,
    status: record.status,
    createdAt: record.createdAt.toISOString(),
  };
}

export interface PickupPassService {
  issuePassForParticipant(input: {
    participantId: string;
    eventId: string;
    actorId?: string | null;
  }): Promise<PickupPass | null>;
  issuePassesForEvent(input: {
    eventId: string;
    actorId?: string | null;
  }): Promise<PickupPass[]>;
  getMyPass(input: {
    userId: string;
    eventId?: string;
  }): Promise<MyPassResponse>;
  regenerateMyPass(input: {
    userId: string;
    eventId: string;
  }): Promise<MyPassResponse>;
}

export function createPickupPassService(deps: {
  repository: PassesRepository;
  qrSecret: string;
}): PickupPassService {
  async function buildMyPassResponse(
    enriched: EnrichedPickupPass,
  ): Promise<MyPassResponse> {
    const qrPayload = signQrPayload(
      enriched.pass.id,
      enriched.pass.eventId,
      deps.qrSecret,
    );
    const qrDataUrl = await generateQrDataUrl(qrPayload);

    return {
      pass: toPickupPassDto(enriched.pass),
      qrPayload,
      qrDataUrl,
      eventName: enriched.eventName,
      mealName: enriched.mealName,
    };
  }

  return {
    async issuePassForParticipant(input): Promise<PickupPass | null> {
      const rawToken = generatePassToken();
      const tokenHash = hashPassToken(rawToken);
      const created = await deps.repository.issueForParticipantIfEligible({
        participantId: input.participantId,
        eventId: input.eventId,
        tokenHash,
        actorId: input.actorId ?? null,
      });
      return created ? toPickupPassDto(created) : null;
    },

    async issuePassesForEvent(input): Promise<PickupPass[]> {
      const created = await deps.repository.issueForEventLockedParticipants({
        eventId: input.eventId,
        createTokenHash: () => hashPassToken(generatePassToken()),
        actorId: input.actorId ?? null,
      });
      return created.map(toPickupPassDto);
    },

    async getMyPass(input): Promise<MyPassResponse> {
      const found = await deps.repository.findActiveByUser({
        userId: input.userId,
        eventId: input.eventId,
      });
      if (!found) {
        throw new AppError(
          404,
          'PASS_NOT_FOUND',
          'No active pickup pass found. Passes are issued once your meal is locked and the event order is placed.',
        );
      }
      return buildMyPassResponse(found);
    },

    async regenerateMyPass(input): Promise<MyPassResponse> {
      const rawToken = generatePassToken();
      const tokenHash = hashPassToken(rawToken);
      const { pass } = await deps.repository.regenerateForUser({
        userId: input.userId,
        eventId: input.eventId,
        tokenHash,
      });
      return buildMyPassResponse(pass);
    },
  };
}
