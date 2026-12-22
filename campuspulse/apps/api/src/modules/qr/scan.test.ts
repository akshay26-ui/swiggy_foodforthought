import { randomUUID } from 'node:crypto';
import {
  ApiErrorSchema,
  ScanPickupResponseSchema,
  type ParticipantStatus,
} from '@campuspulse/shared';
import type { Express } from 'express';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { signAccessToken } from '../auth/jwt.js';
import type { PickupPassRecord } from './passes.repository.js';
import type { PickupRecordRow, ScanRepository } from './scan.repository.js';
import { createPickupRouter } from './scan.router.js';
import { createScanPickupService } from './scan.service.js';
import { hashPassToken, signQrPayload } from './token.js';

const JWT_SECRET = 'campuspulse-scan-test-jwt-secret-12345';
const QR_SECRET = 'campuspulse-scan-test-hmac-secret-12345';
const EVENT_A = '11111111-1111-4111-8111-111111111111';
const EVENT_B = '22222222-2222-4222-8222-222222222222';
const CAPTAIN_ID = '33333333-3333-4333-8333-333333333333';
const STUDENT_ID = '44444444-4444-4444-8444-444444444444';
const PARTICIPANT_A = '55555555-5555-4555-8555-555555555555';
const PARTICIPANT_B = '66666666-6666-4666-8666-666666666666';
const PASS_A_ID = '77777777-7777-4777-8777-777777777777';
const PASS_B_ID = '88888888-8888-4888-8888-888888888888';

class AsyncMutex {
  private queue: Array<() => void> = [];
  private locked = false;

  async runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    if (!this.locked) {
      this.locked = true;
    } else {
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }
    try {
      return await fn();
    } finally {
      const next = this.queue.shift();
      if (next) next();
      else this.locked = false;
    }
  }
}

function createHarness() {
  const passLocks = new Map<string, AsyncMutex>();
  const getLock = (id: string) => {
    let m = passLocks.get(id);
    if (!m) {
      m = new AsyncMutex();
      passLocks.set(id, m);
    }
    return m;
  };

  const passes = new Map<string, PickupPassRecord>([
    [
      PASS_A_ID,
      {
        id: PASS_A_ID,
        participantId: PARTICIPANT_A,
        eventId: EVENT_A,
        tokenHash: hashPassToken('raw-a'),
        status: 'ACTIVE',
        createdAt: new Date('2027-02-15T14:00:00.000Z'),
      },
    ],
    [
      PASS_B_ID,
      {
        id: PASS_B_ID,
        participantId: PARTICIPANT_B,
        eventId: EVENT_B,
        tokenHash: hashPassToken('raw-b'),
        status: 'ACTIVE',
        createdAt: new Date('2027-02-15T14:00:00.000Z'),
      },
    ],
  ]);

  const participantStatus = new Map<string, ParticipantStatus>([
    [PARTICIPANT_A, 'LOCKED'],
    [PARTICIPANT_B, 'LOCKED'],
  ]);
  const records = new Map<string, PickupRecordRow>();
  const duplicateAttempts: Array<{
    passId: string;
    eventId: string;
    captainId: string;
    attemptedAt: Date;
    priorCaptainId: string | null;
    priorCollectedAt: string | null;
  }> = [];

  const repository: ScanRepository = {
    async recordDuplicateAttempt(input) {
      duplicateAttempts.push(input);
    },
    async runInTransaction(fn) {
      return fn({
        async lockPassAndGetSnapshot({ passId, captainId }) {
          return getLock(passId).runExclusive(async () => {
            await new Promise((r) => setImmediate(r));
            const pass = passes.get(passId);
            if (!pass) return null;
            return {
              pass: { ...pass },
              isCaptainAssignedToPassEvent:
                captainId === CAPTAIN_ID && pass.eventId === EVENT_A,
              mealName: 'Paneer Thali',
              existingRecord: records.get(passId) ?? null,
            };
          });
        },
        async consumePassAndRecordPickup(input) {
          const pass = passes.get(input.passId);
          if (!pass || pass.status !== 'ACTIVE') {
            return {
              ok: false,
              existingRecord: records.get(input.passId) ?? null,
            };
          }
          const updatedPass: PickupPassRecord = { ...pass, status: 'USED' };
          passes.set(input.passId, updatedPass);
          participantStatus.set(input.participantId, 'COLLECTED');
          const record: PickupRecordRow = {
            id: randomUUID(),
            passId: input.passId,
            captainId: input.captainId,
            scannedAt: input.scannedAt,
          };
          records.set(input.passId, record);
          return { ok: true, pass: updatedPass, record };
        },
      });
    },
  };

  const service = createScanPickupService({ repository, qrSecret: QR_SECRET });
  const app = createApp({
    corsOrigin: 'http://localhost:5173',
    checkDb: async () => undefined,
    pickupRouter: createPickupRouter({
      scanPickupService: service,
      jwtSecret: JWT_SECRET,
    }),
  });

  return { app, passes, participantStatus, records, duplicateAttempts };
}

async function withServer(
  app: Express,
  fn: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = app.listen(0);
  try {
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Expected TCP address');
    }
    await fn(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

describe('POST /pickup/scan', () => {
  it('handles 200 COLLECTED, 409 ALREADY_USED, 403 WRONG_EVENT, 400 INVALID_SIGNATURE, and CAPTAIN-only RBAC', async () => {
    const h = createHarness();
    const captainToken = signAccessToken(
      { id: CAPTAIN_ID, email: 'cap@demo.edu', role: 'CAPTAIN' },
      JWT_SECRET,
    );
    const studentToken = signAccessToken(
      { id: STUDENT_ID, email: 'stu@demo.edu', role: 'STUDENT' },
      JWT_SECRET,
    );

    const validTokenA = signQrPayload(PASS_A_ID, EVENT_A, QR_SECRET);
    const validTokenB = signQrPayload(PASS_B_ID, EVENT_B, QR_SECRET);

    await withServer(h.app, async (baseUrl) => {
      // CAPTAIN only
      const forbiddenRes = await fetch(`${baseUrl}/pickup/scan`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify({ eventId: EVENT_A, token: validTokenA }),
      });
      expect(forbiddenRes.status).toBe(403);

      // 400 INVALID_SIGNATURE (tampered)
      const invalidRes = await fetch(`${baseUrl}/pickup/scan`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${captainToken}`,
        },
        body: JSON.stringify({
          eventId: EVENT_A,
          token: `${validTokenA}tampered`,
        }),
      });
      expect(invalidRes.status).toBe(400);
      expect(ApiErrorSchema.parse(await invalidRes.json()).error.code).toBe(
        'INVALID_SIGNATURE',
      );

      // 403 WRONG_EVENT (valid QR signed for Event B scanned under Event A)
      const wrongEventRes = await fetch(`${baseUrl}/pickup/scan`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${captainToken}`,
        },
        body: JSON.stringify({ eventId: EVENT_A, token: validTokenB }),
      });
      expect(wrongEventRes.status).toBe(403);
      expect(ApiErrorSchema.parse(await wrongEventRes.json()).error.code).toBe(
        'WRONG_EVENT',
      );

      // 200 COLLECTED
      const okRes = await fetch(`${baseUrl}/pickup/scan`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${captainToken}`,
        },
        body: JSON.stringify({ eventId: EVENT_A, token: validTokenA }),
      });
      expect(okRes.status).toBe(200);
      const collected = ScanPickupResponseSchema.parse(await okRes.json());
      expect(collected.simulated).toBe(true);
      expect(collected.status).toBe('COLLECTED');
      expect(collected.pass.status).toBe('USED');
      expect(collected.participantStatus).toBe('COLLECTED');
      expect(collected.record.captainId).toBe(CAPTAIN_ID);
      expect(h.participantStatus.get(PARTICIPANT_A)).toBe('COLLECTED');
      expect(h.passes.get(PASS_A_ID)?.status).toBe('USED');

      // 409 ALREADY_USED with prior captainId & timestamp
      const dupRes = await fetch(`${baseUrl}/pickup/scan`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${captainToken}`,
        },
        body: JSON.stringify({ eventId: EVENT_A, token: validTokenA }),
      });
      expect(dupRes.status).toBe(409);
      const dupErr = ApiErrorSchema.parse(await dupRes.json());
      expect(dupErr.error.code).toBe('ALREADY_USED');
      expect(dupErr.error.details).toMatchObject({
        passId: PASS_A_ID,
        captainId: CAPTAIN_ID,
        collectedAt: collected.record.scannedAt,
      });
      expect(h.duplicateAttempts).toHaveLength(1);
      expect(h.duplicateAttempts[0]).toMatchObject({
        passId: PASS_A_ID,
        eventId: EVENT_A,
        captainId: CAPTAIN_ID,
      });
    });
  });

  it('allows exactly one collection when two rapid parallel scans hit the same QR', async () => {
    const h = createHarness();
    const captainToken = signAccessToken(
      { id: CAPTAIN_ID, email: 'cap@demo.edu', role: 'CAPTAIN' },
      JWT_SECRET,
    );
    const validTokenA = signQrPayload(PASS_A_ID, EVENT_A, QR_SECRET);

    await withServer(h.app, async (baseUrl) => {
      const [res1, res2] = await Promise.all([
        fetch(`${baseUrl}/pickup/scan`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${captainToken}`,
          },
          body: JSON.stringify({ eventId: EVENT_A, token: validTokenA }),
        }),
        fetch(`${baseUrl}/pickup/scan`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${captainToken}`,
          },
          body: JSON.stringify({ eventId: EVENT_A, token: validTokenA }),
        }),
      ]);

      const statuses = [res1.status, res2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([200, 409]);
      expect(h.records.size).toBe(1);
      expect(h.duplicateAttempts).toHaveLength(1);
      expect(h.passes.get(PASS_A_ID)?.status).toBe('USED');
      expect(h.participantStatus.get(PARTICIPANT_A)).toBe('COLLECTED');
    });
  });
});
