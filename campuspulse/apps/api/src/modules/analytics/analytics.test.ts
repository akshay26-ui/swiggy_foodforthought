import {
  EventAnalyticsResponseSchema,
  ORGANISER_VS_PLATFORM_NOTE,
} from '@campuspulse/shared';
import type { Express } from 'express';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { signAccessToken } from '../auth/jwt.js';
import type { AnalyticsRepository } from './analytics.repository.js';
import { createAnalyticsRouter } from './analytics.router.js';
import { createAnalyticsService } from './analytics.service.js';
import {
  computeEventAnalytics,
  parseScheduledDeliveryAt,
  type EventAnalyticsSnapshot,
} from './compute.js';

const JWT_SECRET = 'campuspulse-analytics-test-secret-12345';
const EVENT_ID = '11111111-1111-4111-8111-111111111111';
const ORGANISER_ID = '22222222-2222-4222-8222-222222222222';
const OTHER_ORGANISER_ID = '33333333-3333-4333-8333-333333333333';
const STUDENT_ID = '44444444-4444-4444-8444-444444444444';
const ADMIN_ID = '55555555-5555-4555-8555-555555555555';

function makeBaseSnapshot(
  overrides: Partial<EventAnalyticsSnapshot> = {},
): EventAnalyticsSnapshot {
  return {
    eventId: EVENT_ID,
    organiserId: ORGANISER_ID,
    eventName: 'HackNight 2027',
    eventStatus: 'COMPLETED',
    eventDate: new Date('2027-02-15T15:15:00.000Z'),
    deliveryTime: '20:45',
    budgetPerPerson: 150,
    sponsorContribution: 2000,
    targetParticipants: 150,
    minThreshold: 50,
    batch: {
      lockedCount: 150,
      finalTierPrice: 125,
      placedAt: new Date('2027-02-15T19:00:00.000Z'),
    },
    receivedAt: new Date('2027-02-15T20:40:00.000Z'),
    funnelCounts: {
      registered: 200,
      selected: 180,
      paid: 155,
      locked: 150,
      collected: 140,
    },
    collectedPaymentsTotal: 18_750,
    qr: {
      completedScans: 140,
      duplicateAttempts: 10,
    },
    surplus: {
      eligibleUnits: 2,
      claimedUnits: 6,
      ineligibleUnits: 2,
      pendingUnits: 0,
      disposedUnits: 0,
    },
    ...overrides,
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

describe('computeEventAnalytics', () => {
  it('computes all KPIs, funnel percentages, and separate organiser/platform financials', () => {
    const result = computeEventAnalytics(
      makeBaseSnapshot(),
      new Date('2027-02-15T22:00:00.000Z'),
    );

    expect(result.simulated).toBe(true);
    expect(result.kpis.lockedToOrderConversion.percent).toBe(100);
    expect(result.kpis.thresholdAchieved.achieved).toBe(true);
    expect(result.kpis.finalTierPrice.pricePerMeal).toBe(125);
    expect(result.kpis.finalTierPrice.isFinal).toBe(true);

    expect(result.kpis.onTimeHandover.status).toBe('ON_TIME');
    expect(result.kpis.onTimeHandover.isOnTime).toBe(true);
    expect(result.kpis.onTimeHandover.deltaMinutes).toBe(-5);

    // 140 / (140 + 10) = 93.3%
    expect(result.kpis.qrHandoverAccuracy.percent).toBe(93.3);
    // 6 claimed / (2 eligible + 6 claimed) = 75.0%
    expect(result.kpis.surplusRecoveryRate.percent).toBe(75);
    expect(result.kpis.surplusRecoveryRate.eligibleUnits).toBe(8);
    expect(result.kpis.surplusRecoveryRate.totalSurplusUnits).toBe(10);

    // GMV = 150 * 125 = 18,750; 5% contribution estimate = 938
    expect(result.financials.grossOrderValue).toBe(18_750);
    expect(result.financials.platformContributionEstimate).toBe(938);
    // Organiser savings = (150 - 125) * 150 = 3,750 (separate from platform contribution)
    expect(result.financials.organiserBudgetSavings).toBe(3_750);
    expect(result.financials.perMealBudgetSaving).toBe(25);
    expect(result.financials.note).toBe(ORGANISER_VS_PLATFORM_NOTE);

    expect(result.funnel.map((s) => s.stage)).toEqual([
      'REGISTERED',
      'SELECTED',
      'PAID',
      'LOCKED',
      'COLLECTED',
    ]);
    expect(result.funnel.map((s) => s.percentageOfRegistered)).toEqual([
      100, 90, 77.5, 75, 70,
    ]);
  });

  it('handles zero-activity events, late handover, and below-threshold state cleanly', () => {
    const empty = computeEventAnalytics(
      makeBaseSnapshot({
        eventStatus: 'DRAFT',
        batch: null,
        receivedAt: null,
        funnelCounts: {
          registered: 0,
          selected: 0,
          paid: 0,
          locked: 0,
          collected: 0,
        },
        collectedPaymentsTotal: 0,
        qr: { completedScans: 0, duplicateAttempts: 0 },
        surplus: {
          eligibleUnits: 0,
          claimedUnits: 0,
          ineligibleUnits: 0,
          pendingUnits: 0,
          disposedUnits: 0,
        },
      }),
    );

    expect(empty.kpis.lockedToOrderConversion.percent).toBeNull();
    expect(empty.kpis.thresholdAchieved.achieved).toBe(false);
    expect(empty.kpis.finalTierPrice.pricePerMeal).toBeNull();
    expect(empty.kpis.finalTierPrice.isFinal).toBe(false);
    expect(empty.kpis.onTimeHandover.status).toBe('PENDING');
    expect(empty.kpis.qrHandoverAccuracy.percent).toBeNull();
    expect(empty.kpis.surplusRecoveryRate.percent).toBeNull();
    expect(empty.financials.organiserBudgetSavings).toBe(0);
    expect(empty.funnel.every((s) => s.percentageOfRegistered === 0)).toBe(
      true,
    );

    const late = computeEventAnalytics(
      makeBaseSnapshot({
        deliveryTime: '8:45 PM',
        receivedAt: new Date('2027-02-15T21:00:00.000Z'),
      }),
    );
    expect(late.kpis.onTimeHandover.status).toBe('LATE');
    expect(late.kpis.onTimeHandover.isOnTime).toBe(false);
    expect(late.kpis.onTimeHandover.deltaMinutes).toBe(15);
  });

  it('parses both 24h and 12h delivery times deterministically', () => {
    const base = new Date('2027-02-15T06:00:00.000Z');
    expect(parseScheduledDeliveryAt(base, '20:45')?.toISOString()).toBe(
      '2027-02-15T20:45:00.000Z',
    );
    expect(parseScheduledDeliveryAt(base, '8:45 PM')?.toISOString()).toBe(
      '2027-02-15T20:45:00.000Z',
    );
    expect(parseScheduledDeliveryAt(base, 'invalid')).toBeNull();
  });
});

describe('GET /events/:id/analytics', () => {
  it('enforces ORGANISER ownership / ADMIN access and returns validated payload', async () => {
    const snapshot = makeBaseSnapshot();
    const repository: AnalyticsRepository = {
      async getEventAnalyticsSnapshot(eventId) {
        return eventId === EVENT_ID ? snapshot : null;
      },
    };
    const analyticsService = createAnalyticsService({ repository });
    const app = createApp({
      corsOrigin: 'http://localhost:5173',
      checkDb: async () => undefined,
      analyticsRouter: createAnalyticsRouter({
        analyticsService,
        jwtSecret: JWT_SECRET,
      }),
    });

    const orgToken = signAccessToken(
      { id: ORGANISER_ID, email: 'org@demo.edu', role: 'ORGANISER' },
      JWT_SECRET,
    );
    const otherOrgToken = signAccessToken(
      { id: OTHER_ORGANISER_ID, email: 'org2@demo.edu', role: 'ORGANISER' },
      JWT_SECRET,
    );
    const studentToken = signAccessToken(
      { id: STUDENT_ID, email: 'stu@demo.edu', role: 'STUDENT' },
      JWT_SECRET,
    );
    const adminToken = signAccessToken(
      { id: ADMIN_ID, email: 'admin@demo.edu', role: 'ADMIN' },
      JWT_SECRET,
    );

    await withServer(app, async (baseUrl) => {
      const noAuth = await fetch(`${baseUrl}/events/${EVENT_ID}/analytics`);
      expect(noAuth.status).toBe(401);

      const stuRes = await fetch(`${baseUrl}/events/${EVENT_ID}/analytics`, {
        headers: { authorization: `Bearer ${studentToken}` },
      });
      expect(stuRes.status).toBe(403);

      const otherOrgRes = await fetch(
        `${baseUrl}/events/${EVENT_ID}/analytics`,
        {
          headers: { authorization: `Bearer ${otherOrgToken}` },
        },
      );
      expect(otherOrgRes.status).toBe(403);

      const okRes = await fetch(`${baseUrl}/events/${EVENT_ID}/analytics`, {
        headers: { authorization: `Bearer ${orgToken}` },
      });
      expect(okRes.status).toBe(200);
      const parsed = EventAnalyticsResponseSchema.parse(await okRes.json());
      expect(parsed.simulated).toBe(true);
      expect(parsed.eventName).toBe('HackNight 2027');
      expect(parsed.financials.note).toBe(ORGANISER_VS_PLATFORM_NOTE);

      const adminRes = await fetch(`${baseUrl}/events/${EVENT_ID}/analytics`, {
        headers: { authorization: `Bearer ${adminToken}` },
      });
      expect(adminRes.status).toBe(200);

      const missingRes = await fetch(
        `${baseUrl}/events/99999999-9999-4999-8999-999999999999/analytics`,
        {
          headers: { authorization: `Bearer ${adminToken}` },
        },
      );
      expect(missingRes.status).toBe(404);
    });
  });
});
