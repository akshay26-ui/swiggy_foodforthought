import type { ScanPickupResponse } from '@campuspulse/shared';
import { AppError } from '../../utils/errors.js';
import type { ScanRepository } from './scan.repository.js';
import { extractPassIdFromQrPayload, verifyQrPayload } from './token.js';

export interface ScanPickupService {
  scanPass(
    input: {
      eventId: string;
      token: string;
      captainId: string;
    },
    options?: { now?: Date },
  ): Promise<ScanPickupResponse>;
}

export function createScanPickupService(deps: {
  repository: ScanRepository;
  qrSecret: string;
}): ScanPickupService {
  return {
    async scanPass(input, options): Promise<ScanPickupResponse> {
      const now = options?.now ?? new Date();
      const passId = extractPassIdFromQrPayload(input.token);
      if (!passId) {
        throw new AppError(
          400,
          'INVALID_SIGNATURE',
          'QR token signature is invalid or malformed',
        );
      }

      const duplicateRef: {
        attempt: {
          passId: string;
          eventId: string;
          priorCaptainId: string | null;
          priorCollectedAt: string | null;
        } | null;
      } = { attempt: null };

      try {
        return await deps.repository.runInTransaction(async (tx) => {
          const snapshot = await tx.lockPassAndGetSnapshot({
            passId,
            captainId: input.captainId,
          });

          // Do not reveal pass existence if not found; return INVALID_SIGNATURE
          if (!snapshot) {
            throw new AppError(
              400,
              'INVALID_SIGNATURE',
              'QR token signature is invalid',
            );
          }

          // First verify HMAC against the pass's OWN eventId so we can cleanly
          // distinguish genuine tampering (400 INVALID_SIGNATURE) from a valid
          // pass belonging to a different event (403 WRONG_EVENT).
          const hmacCheck = verifyQrPayload(
            input.token,
            snapshot.pass.eventId,
            deps.qrSecret,
          );
          if (!hmacCheck.valid) {
            throw new AppError(
              400,
              'INVALID_SIGNATURE',
              'QR token signature verification failed',
            );
          }

          // Ensure pass belongs to the captain's selected/assigned event
          if (
            snapshot.pass.eventId !== input.eventId ||
            !snapshot.isCaptainAssignedToPassEvent
          ) {
            throw new AppError(
              403,
              'WRONG_EVENT',
              'This pickup pass belongs to a different event or you are not assigned to it',
              {
                passEventId: snapshot.pass.eventId,
                requestedEventId: input.eventId,
              },
            );
          }

          // Check single-use status
          if (snapshot.pass.status === 'USED') {
            duplicateRef.attempt = {
              passId: snapshot.pass.id,
              eventId: snapshot.pass.eventId,
              priorCaptainId: snapshot.existingRecord?.captainId ?? null,
              priorCollectedAt:
                snapshot.existingRecord?.scannedAt.toISOString() ?? null,
            };
            throw new AppError(
              409,
              'ALREADY_USED',
              'This pickup pass has already been collected',
              {
                passId: snapshot.pass.id,
                captainId: snapshot.existingRecord?.captainId ?? null,
                collectedAt:
                  snapshot.existingRecord?.scannedAt.toISOString() ?? null,
              },
            );
          }

          if (snapshot.pass.status !== 'ACTIVE') {
            throw new AppError(
              409,
              'PASS_REVOKED',
              `This pickup pass is ${snapshot.pass.status} and cannot be redeemed`,
              {
                passId: snapshot.pass.id,
                status: snapshot.pass.status,
              },
            );
          }

          const consumed = await tx.consumePassAndRecordPickup({
            passId: snapshot.pass.id,
            participantId: snapshot.pass.participantId,
            eventId: snapshot.pass.eventId,
            captainId: input.captainId,
            scannedAt: now,
          });

          if (!consumed.ok) {
            duplicateRef.attempt = {
              passId: snapshot.pass.id,
              eventId: snapshot.pass.eventId,
              priorCaptainId: consumed.existingRecord?.captainId ?? null,
              priorCollectedAt:
                consumed.existingRecord?.scannedAt.toISOString() ?? null,
            };
            throw new AppError(
              409,
              'ALREADY_USED',
              'This pickup pass has already been collected',
              {
                passId: snapshot.pass.id,
                captainId: consumed.existingRecord?.captainId ?? null,
                collectedAt:
                  consumed.existingRecord?.scannedAt.toISOString() ?? null,
              },
            );
          }

          return {
            simulated: true,
            status: 'COLLECTED',
            pass: {
              id: consumed.pass.id,
              participantId: consumed.pass.participantId,
              eventId: consumed.pass.eventId,
              status: consumed.pass.status,
              createdAt: consumed.pass.createdAt.toISOString(),
            },
            record: {
              id: consumed.record.id,
              passId: consumed.record.passId,
              captainId: consumed.record.captainId,
              scannedAt: consumed.record.scannedAt.toISOString(),
            },
            participantStatus: 'COLLECTED',
            mealName: snapshot.mealName,
          };
        });
      } catch (err: unknown) {
        if (duplicateRef.attempt && deps.repository.recordDuplicateAttempt) {
          // Record outside the rolled-back transaction so duplicate scan attempts
          // persist for analytics (QR handover accuracy).
          await deps.repository.recordDuplicateAttempt({
            passId: duplicateRef.attempt.passId,
            eventId: duplicateRef.attempt.eventId,
            captainId: input.captainId,
            attemptedAt: now,
            priorCaptainId: duplicateRef.attempt.priorCaptainId,
            priorCollectedAt: duplicateRef.attempt.priorCollectedAt,
          });
        }
        throw err;
      }
    },
  };
}
