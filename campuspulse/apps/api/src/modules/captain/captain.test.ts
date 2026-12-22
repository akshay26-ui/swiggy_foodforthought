import {
  ApiErrorSchema,
  CaptainEventDetailResponseSchema,
  CaptainEventsListResponseSchema,
  CaptainReconciliationResponseSchema,
  CloseShiftResponseSchema,
  MarkBatchReceivedResponseSchema,
  type BatchStatus,
  type EventStatus,
} from '@campuspulse/shared';
import type { Express } from 'express';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { AppError } from '../../utils/errors.js';
import { signAccessToken } from '../auth/jwt.js';
import { transition } from '../events/state-machine.js';
import { transitionBatch } from './batch-state-machine.js';
import type { CaptainRepository } from './captain.repository.js';
import { createCaptainRouter } from './captain.router.js';
import { createCaptainService } from './captain.service.js';

const JWT_SECRET = 'campuspulse-captain-test-secret-12345';
const EVENT_ID = '11111111-1111-4111-8111-111111111111';
const BATCH_ID = '22222222-2222-4222-8222-222222222222';
const MEAL_1_ID = '33333333-3333-4333-8333-333333333333';
const MEAL_2_ID = '44444444-4444-4444-8444-444444444444';
const CAPTAIN_1_ID = '55555555-5555-4555-8555-555555555555';
const CAPTAIN_2_ID = '66666666-6666-4666-8666-666666666666';
const STUDENT_ID = '77777777-7777-4777-8777-777777777777';

function createHarness(initial?: {
  eventStatus?: EventStatus;
  batchStatus?: BatchStatus;
}) {
  let eventStatus: EventStatus = initial?.eventStatus ?? 'IN_TRANSIT';
  let batchStatus: BatchStatus = initial?.batchStatus ?? 'IN_TRANSIT';
  let receivedByCaptainId: string | null = null;
  let receivedAt: string | null = null;
  let shortfallCount = 0;
  let shortfallNotes: string | null = null;
  let closedAt: string | null = null;
  let closedByCaptainId: string | null = null;
  const collectedCount = 42;
  const lockedCount = 100;

  const packIds = [`pack-${MEAL_1_ID}`, `pack-${MEAL_2_ID}`];

  const makeSummary = () => ({
    eventId: EVENT_ID,
    name: 'HackNight 2027',
    venue: 'Main Auditorium',
    eventDate: '2027-02-15T15:15:00.000Z',
    deliveryTime: '20:45',
    eventStatus,
    batchId: BATCH_ID,
    batchKey: `${EVENT_ID}-BATCH-1`,
    batchStatus,
    lockedCount: 100,
    finalTierPrice: 140,
    totalCollected: 0,
  });

  const repository: CaptainRepository = {
    async listAssignedEvents({ captainId, isAdmin }) {
      if (isAdmin || captainId === CAPTAIN_1_ID) {
        return [makeSummary()];
      }
      return [];
    },
    async getEventDetail({ eventId, captainId, isAdmin }) {
      if (eventId !== EVENT_ID) return null;
      if (!isAdmin && captainId !== CAPTAIN_1_ID) {
        throw new AppError(403, 'FORBIDDEN', 'Not assigned to this event');
      }
      return {
        event: makeSummary(),
        manifest: {
          eventId: EVENT_ID,
          batchStatus,
          totalLocked: 100,
          totalCollected: 0,
          totalRemaining: 100,
          items: [
            {
              mealId: MEAL_1_ID,
              mealName: 'Paneer Thali',
              isVeg: true,
              orderedCount: 60,
              collectedCount: 0,
            },
            {
              mealId: MEAL_2_ID,
              mealName: 'Chicken Biryani Combo',
              isVeg: false,
              orderedCount: 40,
              collectedCount: 0,
            },
          ],
        },
        sealedPacks: [
          {
            id: `pack-${MEAL_1_ID}`,
            mealId: MEAL_1_ID,
            mealName: 'Paneer Thali',
            isVeg: true,
            quantity: 60,
          },
          {
            id: `pack-${MEAL_2_ID}`,
            mealId: MEAL_2_ID,
            mealName: 'Chicken Biryani Combo',
            isVeg: false,
            quantity: 40,
          },
        ],
        receivedByCaptainId,
        receivedAt,
        shortfallCount,
        shortfallNotes,
      };
    },
    async markBatchReceivedTransaction(input) {
      if (!input.isAdmin && input.captainId !== CAPTAIN_1_ID) {
        throw new AppError(403, 'FORBIDDEN', 'Not assigned to this event');
      }
      const nextEventStatus = transition(eventStatus, 'RECEIVED');
      const nextBatchStatus = transitionBatch(batchStatus, 'RECEIVED');

      const confirmed = new Set(input.body.confirmedPackIds);
      const allChecked = packIds.every((id) => confirmed.has(id));
      const hasShortfall =
        input.body.shortfallCount > 0 &&
        Boolean(input.body.shortfallNotes?.trim());

      if (!(input.body.allPacksConfirmed && allChecked) && !hasShortfall) {
        throw new AppError(
          400,
          'PACK_CONFIRMATION_REQUIRED',
          'Confirm all sealed packs or record a shortfall.',
        );
      }

      eventStatus = nextEventStatus;
      batchStatus = nextBatchStatus;
      receivedByCaptainId = input.captainId;
      receivedAt = input.now.toISOString();
      shortfallCount = hasShortfall ? input.body.shortfallCount : 0;
      shortfallNotes = hasShortfall
        ? (input.body.shortfallNotes?.trim() ?? null)
        : null;

      return {
        simulated: true,
        eventId: EVENT_ID,
        batchId: BATCH_ID,
        batchStatus: nextBatchStatus,
        eventStatus: nextEventStatus,
        receivedByCaptainId: input.captainId,
        receivedAt,
        allPacksConfirmed: input.body.allPacksConfirmed && allChecked,
        shortfallCount,
        shortfallNotes,
      };
    },
    async getReconciliation(input) {
      if (input.eventId !== EVENT_ID) return null;
      if (!input.isAdmin && input.captainId !== CAPTAIN_1_ID) {
        throw new AppError(403, 'FORBIDDEN', 'Not assigned to this event');
      }
      const unclaimed = Math.max(0, lockedCount - collectedCount);
      const received = Math.max(0, lockedCount - shortfallCount);
      const balanced = received === collectedCount + unclaimed;
      const incidents = [];
      if (shortfallCount > 0) {
        incidents.push({
          code: 'RECEIPT_SHORTFALL',
          message: shortfallNotes ?? `${shortfallCount} missing`,
          count: shortfallCount,
        });
      }
      if (!balanced) {
        incidents.push({
          code: 'RECONCILIATION_MISMATCH',
          message: `Received (${received}) != collected (${collectedCount}) + unclaimed (${unclaimed}).`,
          count: Math.abs(received - (collectedCount + unclaimed)),
        });
      }
      return {
        eventId: EVENT_ID,
        batchId: BATCH_ID,
        batchStatus,
        eventStatus,
        received,
        locked: lockedCount,
        collected: collectedCount,
        unclaimed,
        balanced,
        canCloseShift: batchStatus === 'RECEIVED' && balanced,
        shortfallCount,
        shortfallNotes,
        incidents,
        closedAt,
        closedByCaptainId,
      };
    },
    async closeShiftTransaction(input) {
      if (!input.isAdmin && input.captainId !== CAPTAIN_1_ID) {
        throw new AppError(403, 'FORBIDDEN', 'Not assigned to this event');
      }
      const nextBatchStatus = transitionBatch(batchStatus, 'COMPLETED');
      let nextEventStatus: EventStatus = eventStatus;
      if (nextEventStatus === 'RECEIVED') {
        nextEventStatus = transition(nextEventStatus, 'DISTRIBUTING');
      }
      nextEventStatus = transition(nextEventStatus, 'COMPLETED');

      const unclaimed = Math.max(0, lockedCount - collectedCount);
      const received = Math.max(0, lockedCount - shortfallCount);
      if (received !== collectedCount + unclaimed) {
        throw new AppError(
          409,
          'RECONCILIATION_MISMATCH',
          'Cannot close shift while counts are unbalanced',
          { received, collected: collectedCount, unclaimed, shortfallCount },
        );
      }
      batchStatus = nextBatchStatus;
      eventStatus = nextEventStatus;
      closedAt = input.now.toISOString();
      closedByCaptainId = input.captainId;
      return {
        simulated: true,
        eventId: EVENT_ID,
        batchId: BATCH_ID,
        batchStatus: nextBatchStatus,
        eventStatus: nextEventStatus,
        received,
        collected: collectedCount,
        unclaimed,
        closedAt,
        closedByCaptainId,
      };
    },
    async getManifestAndPickupsExport(input) {
      if (input.eventId !== EVENT_ID) return null;
      if (!input.isAdmin && input.captainId !== CAPTAIN_1_ID) {
        throw new AppError(403, 'FORBIDDEN', 'Not assigned to this event');
      }
      return {
        eventName: 'HackNight 2027',
        manifest: [
          {
            mealId: MEAL_1_ID,
            mealName: 'Paneer Thali',
            isVeg: true,
            orderedCount: 60,
            collectedCount: 25,
          },
          {
            mealId: MEAL_2_ID,
            mealName: 'Chicken Biryani Combo',
            isVeg: false,
            orderedCount: 40,
            collectedCount: 17,
          },
        ],
        pickups: [
          {
            mealName: 'Paneer Thali',
            isVeg: true,
            participantStatus: 'COLLECTED',
            captainId: CAPTAIN_1_ID,
            collectedAt: '2027-02-15T15:30:00.000Z',
          },
        ],
      };
    },
  };

  return {
    service: createCaptainService({ repository }),
    packIds,
    getState: () => ({ eventStatus, batchStatus, receivedByCaptainId }),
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

describe('captain module', () => {
  it('enforces state machine transitions for batch status', () => {
    expect(transitionBatch('PENDING', 'PLACED')).toBe('PLACED');
    expect(transitionBatch('PLACED', 'IN_TRANSIT')).toBe('IN_TRANSIT');
    expect(transitionBatch('IN_TRANSIT', 'RECEIVED')).toBe('RECEIVED');
    expect(transitionBatch('RECEIVED', 'COMPLETED')).toBe('COMPLETED');
    expect(() => transitionBatch('PLACED', 'RECEIVED')).toThrow(
      /Invalid batch status transition/,
    );
    expect(() => transitionBatch('RECEIVED', 'RECEIVED')).toThrow(
      /Invalid batch status transition/,
    );
  });

  it('lists assigned events, serves manifest, enforces pack confirmation/shortfall, and records captain ID on receive', async () => {
    const h = createHarness();
    const app = createApp({
      corsOrigin: 'http://localhost:5173',
      checkDb: async () => undefined,
      captainRouter: createCaptainRouter({
        captainService: h.service,
        jwtSecret: JWT_SECRET,
      }),
    });

    const captain1Token = signAccessToken(
      { id: CAPTAIN_1_ID, email: 'cap1@demo.edu', role: 'CAPTAIN' },
      JWT_SECRET,
    );
    const captain2Token = signAccessToken(
      { id: CAPTAIN_2_ID, email: 'cap2@demo.edu', role: 'CAPTAIN' },
      JWT_SECRET,
    );
    const studentToken = signAccessToken(
      { id: STUDENT_ID, email: 'stu@demo.edu', role: 'STUDENT' },
      JWT_SECRET,
    );

    await withServer(app, async (baseUrl) => {
      // Student forbidden
      const stuRes = await fetch(`${baseUrl}/captain/events`, {
        headers: { authorization: `Bearer ${studentToken}` },
      });
      expect(stuRes.status).toBe(403);

      // Assigned captain sees HackNight 2027
      const listRes = await fetch(`${baseUrl}/captain/events`, {
        headers: { authorization: `Bearer ${captain1Token}` },
      });
      expect(listRes.status).toBe(200);
      const list = CaptainEventsListResponseSchema.parse(await listRes.json());
      expect(list.events).toHaveLength(1);

      // Unassigned captain gets empty list & 403 on event detail
      const list2 = CaptainEventsListResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/captain/events`, {
            headers: { authorization: `Bearer ${captain2Token}` },
          })
        ).json(),
      );
      expect(list2.events).toHaveLength(0);
      const detail2 = await fetch(`${baseUrl}/captain/events/${EVENT_ID}`, {
        headers: { authorization: `Bearer ${captain2Token}` },
      });
      expect(detail2.status).toBe(403);

      // Detail includes manifest & sealed packs
      const detail = CaptainEventDetailResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/captain/events/${EVENT_ID}`, {
            headers: { authorization: `Bearer ${captain1Token}` },
          })
        ).json(),
      );
      expect(detail.manifest.totalLocked).toBe(100);
      expect(detail.sealedPacks).toHaveLength(2);

      // Reject incomplete confirmation with no shortfall
      const badRes = await fetch(
        `${baseUrl}/captain/events/${EVENT_ID}/receive`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${captain1Token}`,
          },
          body: JSON.stringify({
            confirmedPackIds: [h.packIds[0]],
            allPacksConfirmed: false,
            shortfallCount: 0,
          }),
        },
      );
      expect(badRes.status).toBe(400);

      // Reject allPacksConfirmed=true when one pack ID is missing
      const missingPackRes = await fetch(
        `${baseUrl}/captain/events/${EVENT_ID}/receive`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${captain1Token}`,
          },
          body: JSON.stringify({
            confirmedPackIds: [h.packIds[0]],
            allPacksConfirmed: true,
            shortfallCount: 0,
          }),
        },
      );
      expect(missingPackRes.status).toBe(400);

      // Mark received with all sealed packs confirmed
      const okRes = await fetch(
        `${baseUrl}/captain/events/${EVENT_ID}/receive`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${captain1Token}`,
          },
          body: JSON.stringify({
            confirmedPackIds: h.packIds,
            allPacksConfirmed: true,
            shortfallCount: 0,
          }),
        },
      );
      expect(okRes.status).toBe(200);
      const received = MarkBatchReceivedResponseSchema.parse(
        await okRes.json(),
      );
      expect(received.simulated).toBe(true);
      expect(received.batchStatus).toBe('RECEIVED');
      expect(received.eventStatus).toBe('RECEIVED');
      expect(received.receivedByCaptainId).toBe(CAPTAIN_1_ID);

      // Repeating receive throws 409 INVALID_TRANSITION
      const dupRes = await fetch(
        `${baseUrl}/captain/events/${EVENT_ID}/receive`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${captain1Token}`,
          },
          body: JSON.stringify({
            confirmedPackIds: h.packIds,
            allPacksConfirmed: true,
            shortfallCount: 0,
          }),
        },
      );
      expect(dupRes.status).toBe(409);
      expect(ApiErrorSchema.parse(await dupRes.json()).error.code).toBe(
        'INVALID_TRANSITION',
      );
    });
  });

  it('allows marking batch received with shortfall count and notes and rejects premature ORDER_PLACED -> RECEIVED', async () => {
    const premature = createHarness({
      eventStatus: 'ORDER_PLACED',
      batchStatus: 'PLACED',
    });
    await expect(
      premature.service.markBatchReceived(
        { id: CAPTAIN_1_ID, role: 'CAPTAIN' },
        EVENT_ID,
        {
          confirmedPackIds: premature.packIds,
          allPacksConfirmed: true,
          shortfallCount: 0,
        },
      ),
    ).rejects.toMatchObject({ statusCode: 409, code: 'INVALID_TRANSITION' });

    const h = createHarness();
    const result = await h.service.markBatchReceived(
      { id: CAPTAIN_1_ID, role: 'CAPTAIN' },
      EVENT_ID,
      {
        confirmedPackIds: [h.packIds[0]!],
        allPacksConfirmed: false,
        shortfallCount: 2,
        shortfallNotes: '2 Biryani packs missing from crate #2',
      },
    );
    expect(result.batchStatus).toBe('RECEIVED');
    expect(result.allPacksConfirmed).toBe(false);
    expect(result.shortfallCount).toBe(2);
    expect(result.shortfallNotes).toBe('2 Biryani packs missing from crate #2');
    expect(result.receivedByCaptainId).toBe(CAPTAIN_1_ID);

    // Shortfall causes received (98) != collected (42) + unclaimed (58) -> blocks close-shift
    const recMismatch = await h.service.getReconciliation(
      { id: CAPTAIN_1_ID, role: 'CAPTAIN' },
      EVENT_ID,
    );
    expect(recMismatch.balanced).toBe(false);
    expect(recMismatch.canCloseShift).toBe(false);
    expect(recMismatch.incidents.length).toBeGreaterThanOrEqual(2);
    await expect(
      h.service.closeShift({ id: CAPTAIN_1_ID, role: 'CAPTAIN' }, EVENT_ID),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'RECONCILIATION_MISMATCH',
    });
  });

  it('serves reconciliation, closes shift when balanced, and exports CSV', async () => {
    const h = createHarness({
      eventStatus: 'RECEIVED',
      batchStatus: 'RECEIVED',
    });
    const app = createApp({
      corsOrigin: 'http://localhost:5173',
      checkDb: async () => undefined,
      captainRouter: createCaptainRouter({
        captainService: h.service,
        jwtSecret: JWT_SECRET,
      }),
    });
    const captain1Token = signAccessToken(
      { id: CAPTAIN_1_ID, email: 'cap1@demo.edu', role: 'CAPTAIN' },
      JWT_SECRET,
    );

    await withServer(app, async (baseUrl) => {
      const recRes = await fetch(
        `${baseUrl}/captain/events/${EVENT_ID}/reconciliation`,
        { headers: { authorization: `Bearer ${captain1Token}` } },
      );
      expect(recRes.status).toBe(200);
      const rec = CaptainReconciliationResponseSchema.parse(
        await recRes.json(),
      );
      expect(rec.received).toBe(100);
      expect(rec.collected).toBe(42);
      expect(rec.unclaimed).toBe(58);
      expect(rec.balanced).toBe(true);
      expect(rec.canCloseShift).toBe(true);

      const csvRes = await fetch(
        `${baseUrl}/captain/events/${EVENT_ID}/export.csv`,
        { headers: { authorization: `Bearer ${captain1Token}` } },
      );
      expect(csvRes.status).toBe(200);
      expect(csvRes.headers.get('content-type')).toContain('text/csv');
      const csvText = await csvRes.text();
      expect(csvText).toContain('section,meal_name,diet,ordered_qty');
      expect(csvText).toContain('MANIFEST,Paneer Thali,VEG,60,25,35');
      expect(csvText).toContain(
        `PICKUP,Paneer Thali,VEG,,,,COLLECTED,${CAPTAIN_1_ID}`,
      );

      const closeRes = await fetch(
        `${baseUrl}/captain/events/${EVENT_ID}/close-shift`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${captain1Token}` },
        },
      );
      expect(closeRes.status).toBe(200);
      const closed = CloseShiftResponseSchema.parse(await closeRes.json());
      expect(closed.simulated).toBe(true);
      expect(closed.batchStatus).toBe('COMPLETED');
      expect(closed.eventStatus).toBe('COMPLETED');
      expect(closed.closedByCaptainId).toBe(CAPTAIN_1_ID);
    });
  });

  it('serves reconciliation, closes shift when balanced, and exports CSV', async () => {
    const h = createHarness({
      eventStatus: 'RECEIVED',
      batchStatus: 'RECEIVED',
    });
    const app = createApp({
      corsOrigin: 'http://localhost:5173',
      checkDb: async () => undefined,
      captainRouter: createCaptainRouter({
        captainService: h.service,
        jwtSecret: JWT_SECRET,
      }),
    });
    const captain1Token = signAccessToken(
      { id: CAPTAIN_1_ID, email: 'cap1@demo.edu', role: 'CAPTAIN' },
      JWT_SECRET,
    );

    await withServer(app, async (baseUrl) => {
      const recRes = await fetch(
        `${baseUrl}/captain/events/${EVENT_ID}/reconciliation`,
        { headers: { authorization: `Bearer ${captain1Token}` } },
      );
      expect(recRes.status).toBe(200);
      const rec = CaptainReconciliationResponseSchema.parse(
        await recRes.json(),
      );
      expect(rec.received).toBe(100);
      expect(rec.collected).toBe(42);
      expect(rec.unclaimed).toBe(58);
      expect(rec.balanced).toBe(true);
      expect(rec.canCloseShift).toBe(true);

      const csvRes = await fetch(
        `${baseUrl}/captain/events/${EVENT_ID}/export.csv`,
        { headers: { authorization: `Bearer ${captain1Token}` } },
      );
      expect(csvRes.status).toBe(200);
      expect(csvRes.headers.get('content-type')).toContain('text/csv');
      const csvText = await csvRes.text();
      expect(csvText).toContain('section,meal_name,diet,ordered_qty');
      expect(csvText).toContain('MANIFEST,Paneer Thali,VEG,60,25,35');
      expect(csvText).toContain(
        `PICKUP,Paneer Thali,VEG,,,,COLLECTED,${CAPTAIN_1_ID}`,
      );

      const closeRes = await fetch(
        `${baseUrl}/captain/events/${EVENT_ID}/close-shift`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${captain1Token}` },
        },
      );
      expect(closeRes.status).toBe(200);
      const closed = CloseShiftResponseSchema.parse(await closeRes.json());
      expect(closed.simulated).toBe(true);
      expect(closed.batchStatus).toBe('COMPLETED');
      expect(closed.eventStatus).toBe('COMPLETED');
      expect(closed.closedByCaptainId).toBe(CAPTAIN_1_ID);
    });
  });
});
