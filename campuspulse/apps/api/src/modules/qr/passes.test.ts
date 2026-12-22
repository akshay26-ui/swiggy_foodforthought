import { randomUUID } from 'node:crypto';
import { MyPassResponseSchema, type EventStatus } from '@campuspulse/shared';
import type { Express } from 'express';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { signAccessToken } from '../auth/jwt.js';
import {
  ORDER_PLACED_EVENT_STATUSES,
  type PassesRepository,
  type PickupPassRecord,
} from './passes.repository.js';
import { createPassesRouter } from './passes.router.js';
import { createPickupPassService } from './passes.service.js';
import {
  generatePassToken,
  hashPassToken,
  signQrPayload,
  verifyQrPayload,
} from './token.js';

const JWT_SECRET = 'campuspulse-qr-test-jwt-secret-12345';
const QR_SECRET = 'campuspulse-qr-test-hmac-secret-12345';
const EVENT_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_EVENT_ID = '99999999-9999-4999-8999-999999999999';
const STUDENT_ID = '22222222-2222-4222-8222-222222222222';
const PARTICIPANT_ID = '33333333-3333-4333-8333-333333333333';

function createInMemoryPassesRepo(initial?: { eventStatus?: EventStatus }) {
  let eventStatus: EventStatus = initial?.eventStatus ?? 'ORDER_PLACED';
  const passes: PickupPassRecord[] = [];

  const repository: PassesRepository = {
    async issueForParticipantIfEligible(input) {
      if (!ORDER_PLACED_EVENT_STATUSES.includes(eventStatus)) {
        return null;
      }
      const existing = passes.find(
        (p) => p.participantId === input.participantId && p.status === 'ACTIVE',
      );
      if (existing) return existing;

      const created: PickupPassRecord = {
        id: randomUUID(),
        participantId: input.participantId,
        eventId: input.eventId,
        tokenHash: input.tokenHash,
        status: 'ACTIVE',
        createdAt: new Date(),
      };
      passes.push(created);
      return created;
    },

    async issueForEventLockedParticipants(input) {
      if (!ORDER_PLACED_EVENT_STATUSES.includes(eventStatus)) {
        return [];
      }
      const existing = passes.find(
        (p) => p.participantId === PARTICIPANT_ID && p.status === 'ACTIVE',
      );
      if (existing) return [];

      const created: PickupPassRecord = {
        id: randomUUID(),
        participantId: PARTICIPANT_ID,
        eventId: input.eventId,
        tokenHash: input.createTokenHash(),
        status: 'ACTIVE',
        createdAt: new Date(),
      };
      passes.push(created);
      return [created];
    },

    async findActiveByUser(input) {
      if (input.userId !== STUDENT_ID) return null;
      const active = passes.find(
        (p) =>
          p.participantId === PARTICIPANT_ID &&
          p.status === 'ACTIVE' &&
          (!input.eventId || p.eventId === input.eventId),
      );
      if (!active) return null;
      return {
        pass: active,
        eventName: 'HackNight 2027',
        mealName: 'Paneer Thali',
      };
    },

    async regenerateForUser(input) {
      const revokedPassIds: string[] = [];
      for (const p of passes) {
        if (p.participantId === PARTICIPANT_ID && p.status === 'ACTIVE') {
          p.status = 'REVOKED';
          revokedPassIds.push(p.id);
        }
      }
      const created: PickupPassRecord = {
        id: randomUUID(),
        participantId: PARTICIPANT_ID,
        eventId: input.eventId,
        tokenHash: input.tokenHash,
        status: 'ACTIVE',
        createdAt: new Date(),
      };
      passes.push(created);
      return {
        pass: {
          pass: created,
          eventName: 'HackNight 2027',
          mealName: 'Paneer Thali',
        },
        revokedPassIds,
      };
    },
  };

  return {
    repository,
    passes,
    setEventStatus: (status: EventStatus) => {
      eventStatus = status;
    },
  };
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

describe('QR pickup pass module', () => {
  it('generates 32-byte base64url tokens, stores SHA-256 hash only, and signs/verifies opaque HMAC payloads', () => {
    const raw1 = generatePassToken();
    const raw2 = generatePassToken();
    expect(raw1).not.toBe(raw2);
    expect(Buffer.from(raw1, 'base64url').length).toBe(32);

    const hash = hashPassToken(raw1);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).not.toContain(raw1);

    const passId = randomUUID();
    const payload = signQrPayload(passId, EVENT_ID, QR_SECRET);
    expect(payload.startsWith(`${passId}.`)).toBe(true);
    expect(payload).not.toContain('student');
    expect(payload).not.toContain('@');

    expect(verifyQrPayload(payload, EVENT_ID, QR_SECRET)).toEqual({
      valid: true,
      passId,
    });
    expect(verifyQrPayload(payload, OTHER_EVENT_ID, QR_SECRET)).toEqual({
      valid: false,
      reason: 'INVALID_SIGNATURE',
    });
    expect(verifyQrPayload(`${payload}tamper`, EVENT_ID, QR_SECRET)).toEqual({
      valid: false,
      reason: 'INVALID_SIGNATURE',
    });
    expect(verifyQrPayload('not-a-valid-token', EVENT_ID, QR_SECRET)).toEqual({
      valid: false,
      reason: 'INVALID_FORMAT',
    });
  });

  it('issues pass only when order is placed, returns QR data URL on GET /passes/me, and revokes old pass on regenerate', async () => {
    const store = createInMemoryPassesRepo({ eventStatus: 'LOCKING' });
    const service = createPickupPassService({
      repository: store.repository,
      qrSecret: QR_SECRET,
    });

    // Not issued before ORDER_PLACED
    const beforeOrder = await service.issuePassForParticipant({
      participantId: PARTICIPANT_ID,
      eventId: EVENT_ID,
    });
    expect(beforeOrder).toBeNull();
    expect(store.passes).toHaveLength(0);

    // Order is placed -> pass issued with SHA-256 token_hash
    store.setEventStatus('ORDER_PLACED');
    const issued = await service.issuePassForParticipant({
      participantId: PARTICIPANT_ID,
      eventId: EVENT_ID,
    });
    expect(issued).not.toBeNull();
    expect(issued?.status).toBe('ACTIVE');
    expect(store.passes[0]?.tokenHash).toMatch(/^[a-f0-9]{64}$/);

    // Idempotent duplicate issue returns existing active pass
    const issuedAgain = await service.issuePassForParticipant({
      participantId: PARTICIPANT_ID,
      eventId: EVENT_ID,
    });
    expect(issuedAgain?.id).toBe(issued?.id);
    expect(store.passes).toHaveLength(1);

    const app = createApp({
      corsOrigin: 'http://localhost:5173',
      checkDb: async () => undefined,
      passesRouter: createPassesRouter({
        pickupPassService: service,
        jwtSecret: JWT_SECRET,
      }),
    });

    const studentToken = signAccessToken(
      { id: STUDENT_ID, email: 'student@demo.edu', role: 'STUDENT' },
      JWT_SECRET,
    );

    await withServer(app, async (baseUrl) => {
      const noAuth = await fetch(`${baseUrl}/passes/me`);
      expect(noAuth.status).toBe(401);

      const meRes = await fetch(`${baseUrl}/passes/me?eventId=${EVENT_ID}`, {
        headers: { authorization: `Bearer ${studentToken}` },
      });
      expect(meRes.status).toBe(200);
      const me = MyPassResponseSchema.parse(await meRes.json());
      expect(me.pass.id).toBe(issued?.id);
      expect(me.qrDataUrl.startsWith('data:image/png;base64,')).toBe(true);
      expect(verifyQrPayload(me.qrPayload, EVENT_ID, QR_SECRET)).toEqual({
        valid: true,
        passId: issued!.id,
      });

      // Regenerate revokes the old pass and issues a new ACTIVE pass
      const regenRes = await fetch(`${baseUrl}/passes/regenerate`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify({ eventId: EVENT_ID }),
      });
      expect(regenRes.status).toBe(200);
      const regen = MyPassResponseSchema.parse(await regenRes.json());
      expect(regen.pass.id).not.toBe(issued?.id);
      expect(regen.pass.status).toBe('ACTIVE');
      expect(regen.qrPayload).not.toBe(me.qrPayload);
      expect(store.passes).toHaveLength(2);
      expect(store.passes.find((p) => p.id === issued?.id)?.status).toBe(
        'REVOKED',
      );
      expect(store.passes.find((p) => p.id === regen.pass.id)?.status).toBe(
        'ACTIVE',
      );
      expect(
        store.passes.find((p) => p.id === regen.pass.id)?.tokenHash,
      ).not.toBe(store.passes.find((p) => p.id === issued?.id)?.tokenHash);
    });
  });
});
