import {
  DEMO_FAST_FORWARD_LABEL,
  DemoFastForwardResponseSchema,
  DemoResetResponseSchema,
  SimulatedAdapterResponseFieldsSchema,
  type LiveProgressUpdate,
} from '@campuspulse/shared';
import type { Express } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { SEED_EVENT } from '../../db/seed/data.js';
import { signAccessToken } from '../auth/jwt.js';
import type { DemoRepository } from './demo.repository.js';
import { createDemoRouter } from './demo.router.js';
import { createDemoService } from './demo.service.js';

const JWT_SECRET = 'campuspulse-demo-test-secret-12345';
const ADMIN = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'admin@campuspulse.demo',
  role: 'ADMIN' as const,
};
const ORGANISER = {
  id: '22222222-2222-4222-8222-222222222222',
  email: 'organiser@campuspulse.demo',
  role: 'ORGANISER' as const,
};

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

describe('demo admin endpoints', () => {
  it('enforces ADMIN-only access on POST /admin/demo/reset and returns simulated metadata', async () => {
    const resetHackNightEvent = vi.fn(async () => ({
      eventId: SEED_EVENT.id,
      eventName: SEED_EVENT.name,
      status: 'DRAFT' as const,
      clearedCounts: {
        participants: 150,
        payments: 150,
        pickupPasses: 150,
        pickupRecords: 12,
        rescueItems: 3,
        orders: 1,
        batches: 1,
        quotes: 5,
        rfqs: 1,
        menuItems: 3,
        auditLogs: 25,
      },
    }));

    const repository: DemoRepository = {
      resetHackNightEvent,
      fastForwardLockedParticipants: vi.fn(),
    };
    const demoService = createDemoService({ repository });
    const app = createApp({
      corsOrigin: 'http://localhost:5173',
      checkDb: async () => undefined,
      demoRouter: createDemoRouter({ demoService, jwtSecret: JWT_SECRET }),
    });

    const adminToken = signAccessToken(ADMIN, JWT_SECRET);
    const orgToken = signAccessToken(ORGANISER, JWT_SECRET);

    await withServer(app, async (baseUrl) => {
      const noAuth = await fetch(`${baseUrl}/admin/demo/reset`, {
        method: 'POST',
      });
      expect(noAuth.status).toBe(401);

      const forbidden = await fetch(`${baseUrl}/admin/demo/reset`, {
        method: 'POST',
        headers: { authorization: `Bearer ${orgToken}` },
      });
      expect(forbidden.status).toBe(403);

      const okRes = await fetch(`${baseUrl}/admin/demo/reset`, {
        method: 'POST',
        headers: { authorization: `Bearer ${adminToken}` },
      });
      expect(okRes.status).toBe(200);
      const parsed = DemoResetResponseSchema.parse(await okRes.json());
      expect(SimulatedAdapterResponseFieldsSchema.parse(parsed)).toEqual({
        simulated: true,
        provider: 'SIMULATED_DEMO',
      });
      expect(parsed.eventId).toBe(SEED_EVENT.id);
      expect(parsed.eventName).toBe('HackNight 2027');
      expect(parsed.status).toBe('DRAFT');
      expect(parsed.clearedCounts.participants).toBe(150);
      expect(resetHackNightEvent).toHaveBeenCalledTimes(1);
    });
  });

  it('fast-forwards simulated payments, emits progress:update, unlocks ₹125 tier, and triggers auto-order at 150', async () => {
    const progressEvents: LiveProgressUpdate[] = [];
    const handleParticipantLocked = vi.fn(async () => ({
      simulated: true as const,
      triggered: true,
      duplicate: false,
      batch: {
        id: '33333333-3333-4333-8333-333333333333',
        eventId: SEED_EVENT.id,
        batchKey: `${SEED_EVENT.id}-BATCH-1`,
        lockedCount: 150,
        finalTierPrice: 125,
        status: 'PLACED' as const,
        placedAt: '2027-02-15T12:00:00.000Z',
      },
      externalOrderRef: 'SIM-DEMO150',
      eventStatus: 'ORDER_PLACED' as const,
      validationReport: [],
    }));

    const repository: DemoRepository = {
      resetHackNightEvent: vi.fn(),
      fastForwardLockedParticipants: vi.fn(async (input) => ({
        eventId: input.eventId,
        eventStatus: 'LOCKING' as const,
        targetParticipants: 150,
        previousLockedCount: 94,
        addedLockedCount: 56,
        lockedCount: 150,
        lastLocked: {
          participantId: '44444444-4444-4444-8444-444444444444',
          userId: '55555555-5555-4555-8555-555555555555',
          paymentId: '66666666-6666-4666-8666-666666666666',
        },
      })),
    };

    const demoService = createDemoService({
      repository,
      autoOrderService: { handleParticipantLocked },
      onProgressUpdate: (update) => progressEvents.push(update),
    });

    const app = createApp({
      corsOrigin: 'http://localhost:5173',
      checkDb: async () => undefined,
      demoRouter: createDemoRouter({ demoService, jwtSecret: JWT_SECRET }),
    });

    const adminToken = signAccessToken(ADMIN, JWT_SECRET);
    const orgToken = signAccessToken(ORGANISER, JWT_SECRET);

    await withServer(app, async (baseUrl) => {
      const forbidden = await fetch(`${baseUrl}/admin/demo/fast-forward`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${orgToken}`,
        },
        body: JSON.stringify({ targetLockedCount: 150 }),
      });
      expect(forbidden.status).toBe(403);

      const okRes = await fetch(`${baseUrl}/admin/demo/fast-forward`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ targetLockedCount: 150 }),
      });
      expect(okRes.status).toBe(200);
      const parsed = DemoFastForwardResponseSchema.parse(await okRes.json());

      expect(SimulatedAdapterResponseFieldsSchema.parse(parsed)).toEqual({
        simulated: true,
        provider: 'SIMULATED_PAYMENT',
      });
      expect(parsed.label).toBe(DEMO_FAST_FORWARD_LABEL);
      expect(parsed.previousLockedCount).toBe(94);
      expect(parsed.addedLockedCount).toBe(56);
      expect(parsed.lockedCount).toBe(150);
      expect(parsed.pricePerMeal).toBe(125);
      expect(parsed.eventStatus).toBe('ORDER_PLACED');
      expect(parsed.batchTriggered).toBe(true);
      expect(parsed.batchKey).toBe(`${SEED_EVENT.id}-BATCH-1`);
      expect(parsed.externalOrderRef).toBe('SIM-DEMO150');

      expect(progressEvents).toHaveLength(1);
      expect(progressEvents[0]).toMatchObject({
        eventId: SEED_EVENT.id,
        locked: 150,
        target: 150,
        pricePerMeal: 125,
      });
      expect(handleParticipantLocked).toHaveBeenCalledTimes(1);
    });
  });

  it('rejects invalid targetLockedCount values with 400 validation error', async () => {
    const repository: DemoRepository = {
      resetHackNightEvent: vi.fn(),
      fastForwardLockedParticipants: vi.fn(),
    };
    const demoService = createDemoService({ repository });
    const app = createApp({
      corsOrigin: 'http://localhost:5173',
      checkDb: async () => undefined,
      demoRouter: createDemoRouter({ demoService, jwtSecret: JWT_SECRET }),
    });

    const adminToken = signAccessToken(ADMIN, JWT_SECRET);

    await withServer(app, async (baseUrl) => {
      const badRes = await fetch(`${baseUrl}/admin/demo/fast-forward`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ targetLockedCount: 0 }),
      });
      expect(badRes.status).toBe(400);
    });
  });
});
