import { randomUUID } from 'node:crypto';
import {
  ApiErrorSchema,
  RESCUE_RACK_BANNER_TEXT,
  RescueActionResponseSchema,
  RescueItemsListResponseSchema,
  type RescueItem,
} from '@campuspulse/shared';
import type { Express } from 'express';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { AppError } from '../../utils/errors.js';
import { signAccessToken } from '../auth/jwt.js';
import { evaluateRescueEligibility } from './eligibility.js';
import type { RescueRackRepository } from './rescue-rack.repository.js';
import { createRescueRackRouter } from './rescue-rack.router.js';
import { createRescueRackService } from './rescue-rack.service.js';

const JWT_SECRET = 'campuspulse-rescue-test-secret-12345';
const EVENT_ID = '11111111-1111-4111-8111-111111111111';
const MEAL_ID = '22222222-2222-4222-8222-222222222222';
const ORGANISER_ID = '33333333-3333-4333-8333-333333333333';
const STUDENT_ID = '44444444-4444-4444-8444-444444444444';

function createInMemoryRepo() {
  const items: RescueItem[] = [];
  const auditReasons: string[] = [];

  const repository: RescueRackRepository = {
    async listItems(input) {
      return input?.eventId
        ? items.filter((i) => i.eventId === input.eventId)
        : [...items];
    },
    async generateForEvent(input) {
      const existing = items.some((i) => i.eventId === input.eventId);
      if (existing) {
        return {
          createdCount: 0,
          items: items.filter((i) => i.eventId === input.eventId),
        };
      }
      const created: RescueItem = {
        id: randomUUID(),
        eventId: input.eventId,
        eventName: 'HackNight 2027',
        mealId: MEAL_ID,
        mealName: 'Paneer Thali',
        quantity: 12,
        eligibilityStatus: 'PENDING',
        checklist: null,
        isSimulated: true,
        createdAt: input.now.toISOString(),
      };
      items.push(created);
      return { createdCount: 1, items: [created] };
    },
    async evaluateChecklist(input) {
      const item = items.find((i) => i.id === input.itemId);
      if (!item) throw new AppError(404, 'RESCUE_ITEM_NOT_FOUND', 'Not found');
      const evalResult = evaluateRescueEligibility(input.checklist);
      item.eligibilityStatus = evalResult.status;
      item.checklist = {
        served: input.checklist.served,
        opened: input.checklist.opened,
        withinTimeTempWindow: input.checklist.withinTimeTempWindow,
        sealedAndLabelled: input.checklist.sealedAndLabelled,
        withinShelfLife: input.checklist.withinShelfLife,
        ...(evalResult.failureReasons.length > 0
          ? { reason: evalResult.failureReasons.join(' ') }
          : {}),
        evaluatedAt: input.now.toISOString(),
      };
      if (evalResult.failureReasons.length > 0) {
        auditReasons.push(...evalResult.failureReasons);
      }
      return { item: { ...item }, failureReasons: evalResult.failureReasons };
    },
    async claimItem(input) {
      const item = items.find((i) => i.id === input.itemId);
      if (!item) throw new AppError(404, 'RESCUE_ITEM_NOT_FOUND', 'Not found');
      if (!item.checklist) {
        throw new AppError(
          409,
          'CHECKLIST_REQUIRED',
          'Checklist required before CLAIMED',
        );
      }
      if (item.eligibilityStatus !== 'ELIGIBLE') {
        throw new AppError(409, 'NOT_ELIGIBLE', 'Item not eligible');
      }
      item.eligibilityStatus = 'CLAIMED';
      return { ...item };
    },
    async disposeItem(input) {
      const item = items.find((i) => i.id === input.itemId);
      if (!item) throw new AppError(404, 'RESCUE_ITEM_NOT_FOUND', 'Not found');
      if (!item.checklist) {
        throw new AppError(
          409,
          'CHECKLIST_REQUIRED',
          'Checklist required before DISPOSED',
        );
      }
      item.eligibilityStatus = 'DISPOSED';
      return { ...item };
    },
  };

  return { repository, items, auditReasons };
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

describe('Rescue Rack module', () => {
  it('evaluates eligibility strictly (all pass -> ELIGIBLE; any fail -> INELIGIBLE with reasons)', () => {
    expect(
      evaluateRescueEligibility({
        served: false,
        opened: false,
        withinTimeTempWindow: true,
        sealedAndLabelled: true,
        withinShelfLife: true,
      }),
    ).toEqual({ status: 'ELIGIBLE', failureReasons: [] });

    const servedFail = evaluateRescueEligibility({
      served: true,
      opened: false,
      withinTimeTempWindow: true,
      sealedAndLabelled: true,
      withinShelfLife: true,
    });
    expect(servedFail.status).toBe('INELIGIBLE');
    expect(servedFail.failureReasons[0]).toMatch(/served/i);

    const multiFail = evaluateRescueEligibility({
      served: false,
      opened: true,
      withinTimeTempWindow: false,
      sealedAndLabelled: false,
      withinShelfLife: false,
    });
    expect(multiFail.status).toBe('INELIGIBLE');
    expect(multiFail.failureReasons).toHaveLength(4);
  });

  it('blocks CLAIMED and DISPOSED without checklist, logs INELIGIBLE reason, and simulates claim', async () => {
    const store = createInMemoryRepo();
    const service = createRescueRackService({ repository: store.repository });
    const app = createApp({
      corsOrigin: 'http://localhost:5173',
      checkDb: async () => undefined,
      rescueRackRouter: createRescueRackRouter({
        rescueRackService: service,
        jwtSecret: JWT_SECRET,
      }),
    });

    const orgToken = signAccessToken(
      { id: ORGANISER_ID, email: 'org@demo.edu', role: 'ORGANISER' },
      JWT_SECRET,
    );
    const studentToken = signAccessToken(
      { id: STUDENT_ID, email: 'stu@demo.edu', role: 'STUDENT' },
      JWT_SECRET,
    );

    await withServer(app, async (baseUrl) => {
      // Generate PENDING rescue items (and idempotent re-run)
      const gen1 = await fetch(
        `${baseUrl}/rescue-rack/events/${EVENT_ID}/generate`,
        { method: 'POST', headers: { authorization: `Bearer ${orgToken}` } },
      );
      expect(gen1.status).toBe(200);
      const gen1Body = (await gen1.json()) as { createdCount: number };
      expect(gen1Body.createdCount).toBe(1);

      const listBody = RescueItemsListResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/rescue-rack/items`, {
            headers: { authorization: `Bearer ${studentToken}` },
          })
        ).json(),
      );
      expect(listBody.simulated).toBe(true);
      expect(listBody.banner).toBe(RESCUE_RACK_BANNER_TEXT);
      const itemId = listBody.items[0]!.id;

      // Hard block: CLAIMED without checklist -> 409 CHECKLIST_REQUIRED
      const claimNoChecklist = await fetch(
        `${baseUrl}/rescue-rack/items/${itemId}/claim`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${studentToken}` },
        },
      );
      expect(claimNoChecklist.status).toBe(409);
      expect(
        ApiErrorSchema.parse(await claimNoChecklist.json()).error.code,
      ).toBe('CHECKLIST_REQUIRED');

      // Hard block: DISPOSED without checklist -> 409 CHECKLIST_REQUIRED
      const disposeNoChecklist = await fetch(
        `${baseUrl}/rescue-rack/items/${itemId}/dispose`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${orgToken}`,
          },
          body: JSON.stringify({ reason: 'Passed window' }),
        },
      );
      expect(disposeNoChecklist.status).toBe(409);
      expect(
        ApiErrorSchema.parse(await disposeNoChecklist.json()).error.code,
      ).toBe('CHECKLIST_REQUIRED');

      // Failing checklist -> INELIGIBLE + logged reason, claim blocked
      const failCheckRes = await fetch(
        `${baseUrl}/rescue-rack/items/${itemId}/checklist`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${orgToken}`,
          },
          body: JSON.stringify({
            served: false,
            opened: true,
            withinTimeTempWindow: true,
            sealedAndLabelled: true,
            withinShelfLife: true,
          }),
        },
      );
      const failCheck = RescueActionResponseSchema.parse(
        await failCheckRes.json(),
      );
      expect(failCheck.item.eligibilityStatus).toBe('INELIGIBLE');
      expect(failCheck.failureReasons?.length).toBeGreaterThan(0);
      expect(store.auditReasons.length).toBeGreaterThan(0);

      const claimIneligible = await fetch(
        `${baseUrl}/rescue-rack/items/${itemId}/claim`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${studentToken}` },
        },
      );
      expect(claimIneligible.status).toBe(409);
      expect(
        ApiErrorSchema.parse(await claimIneligible.json()).error.code,
      ).toBe('NOT_ELIGIBLE');

      // Passing checklist -> ELIGIBLE -> simulated CLAIMED
      const passCheckRes = await fetch(
        `${baseUrl}/rescue-rack/items/${itemId}/checklist`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${orgToken}`,
          },
          body: JSON.stringify({
            served: false,
            opened: false,
            withinTimeTempWindow: true,
            sealedAndLabelled: true,
            withinShelfLife: true,
          }),
        },
      );
      const passCheck = RescueActionResponseSchema.parse(
        await passCheckRes.json(),
      );
      expect(passCheck.item.eligibilityStatus).toBe('ELIGIBLE');

      const claimOkRes = await fetch(
        `${baseUrl}/rescue-rack/items/${itemId}/claim`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${studentToken}` },
        },
      );
      expect(claimOkRes.status).toBe(200);
      const claimed = RescueActionResponseSchema.parse(await claimOkRes.json());
      expect(claimed.simulated).toBe(true);
      expect(claimed.item.eligibilityStatus).toBe('CLAIMED');
      expect(claimed.item.isSimulated).toBe(true);
    });
  });
});
