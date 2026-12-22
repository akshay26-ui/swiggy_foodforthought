import {
  SIMULATED_INTEGRATIONS_CATALOG,
  SimulatedAdapterResponseFieldsSchema,
  SimulatedProviderSchema,
  type PantryBasketItem,
  type RfqPayload,
} from '@campuspulse/shared';
import { describe, expect, it } from 'vitest';
import { SimulatedInstamartAdapter } from './instamart/index.js';
import { SimulatedPaymentProvider } from './payment/index.js';
import { SimulatedSwiggyAdapter } from './swiggy/index.js';
import {
  generateSimulatedVendorBids,
  type SeededRestaurantInfo,
} from './vendor-sim/index.js';

const SAMPLE_RFQ: RfqPayload = {
  eventName: 'HackNight 2027',
  targetParticipants: 150,
  budgetCeiling: 150,
  mealSlot: 'DINNER',
  deliveryTime: '20:45',
  menuChoices: 3,
  vegSplit: { veg: 90, nonVeg: 60 },
  packaging: 'sealed individual',
  receivingPoint: 'College Auditorium',
  quoteValidityHours: 24,
};

const SAMPLE_RESTAURANTS: SeededRestaurantInfo[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Restaurant A',
    rating: '4.60',
    capacity: 250,
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Restaurant B',
    rating: '4.40',
    capacity: 200,
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Restaurant C',
    rating: '4.50',
    capacity: 180,
  },
];

const SAMPLE_BASKET: PantryBasketItem[] = [
  {
    itemId: '44444444-4444-4444-8444-444444444444',
    name: 'Maggi',
    quantity: 6,
    unit: 'packs',
  },
];

function assertSimulatedPayload(label: string, payload: unknown): void {
  const parsed = SimulatedAdapterResponseFieldsSchema.safeParse(payload);
  expect(
    parsed.success,
    `Integration response "${label}" must include simulated: true and provider: "SIMULATED_<NAME>"`,
  ).toBe(true);
  if (parsed.success) {
    expect(parsed.data.simulated).toBe(true);
    expect(parsed.data.provider).toMatch(/^SIMULATED_[A-Z_]+$/);
  }
}

describe('simulated integration response audit', () => {
  it('verifies every simulated adapter returns simulated: true and provider: "SIMULATED_<NAME>"', async () => {
    const paymentProvider = new SimulatedPaymentProvider();
    const swiggyAdapter = new SimulatedSwiggyAdapter({ stepDelayMs: 60_000 });
    const instamartAdapter = new SimulatedInstamartAdapter();

    try {
      const paymentSuccess = await paymentProvider.initiateCharge({
        participantId: '55555555-5555-4555-8555-555555555555',
        amount: 140,
        idempotencyKey: 'audit-pay-success-001',
        scenario: 'SUCCESS',
      });
      const paymentFail = await paymentProvider.initiateCharge({
        participantId: '55555555-5555-4555-8555-555555555555',
        amount: 140,
        idempotencyKey: 'audit-pay-fail-001',
        scenario: 'FAIL',
      });
      const paymentTimeout = await paymentProvider.initiateCharge({
        participantId: '55555555-5555-4555-8555-555555555555',
        amount: 140,
        idempotencyKey: 'audit-pay-timeout-001',
        scenario: 'TIMEOUT',
      });

      const batchOrder = await swiggyAdapter.placeBatchOrder({
        eventId: '66666666-6666-4666-8666-666666666666',
        batchId: '77777777-7777-4777-8777-777777777777',
        batchKey: 'audit-BATCH-1',
        restaurantId: '11111111-1111-4111-8111-111111111111',
        lockedCount: 150,
        unitPrice: 125,
        totalBatchPrice: 18_750,
        venue: 'Main Auditorium',
        deliveryTime: '20:45',
      });
      const deliveryStatus = await swiggyAdapter.trackDelivery(
        batchOrder.externalRef,
      );

      const instamartCheckout =
        await instamartAdapter.checkoutBasket(SAMPLE_BASKET);

      const vendorBids = generateSimulatedVendorBids(
        SAMPLE_RFQ,
        SAMPLE_RESTAURANTS,
      );

      const responses: Array<[string, unknown]> = [
        ['payment.SUCCESS', paymentSuccess],
        ['payment.FAIL', paymentFail],
        ['payment.TIMEOUT', paymentTimeout],
        ['swiggy.placeBatchOrder', batchOrder],
        ['swiggy.trackDelivery', deliveryStatus],
        ['instamart.checkoutBasket', instamartCheckout],
        ...vendorBids.map((bid, index): [string, unknown] => [
          `vendorSim.bid[${index}]`,
          bid,
        ]),
      ];

      for (const [label, payload] of responses) {
        assertSimulatedPayload(label, payload);
      }
    } finally {
      swiggyAdapter.dispose();
    }
  });

  it('rejects payloads missing simulated: true or a SIMULATED_<NAME> provider', () => {
    expect(
      SimulatedAdapterResponseFieldsSchema.safeParse({
        provider: 'SIMULATED_PAYMENT',
      }).success,
    ).toBe(false);
    expect(
      SimulatedAdapterResponseFieldsSchema.safeParse({
        simulated: false,
        provider: 'SIMULATED_PAYMENT',
      }).success,
    ).toBe(false);
    expect(
      SimulatedAdapterResponseFieldsSchema.safeParse({
        simulated: true,
        provider: 'LIVE_SWIGGY',
      }).success,
    ).toBe(false);
  });

  it('keeps the demo modal catalog aligned with SimulatedProviderSchema', () => {
    expect(SIMULATED_INTEGRATIONS_CATALOG.length).toBeGreaterThanOrEqual(7);
    for (const entry of SIMULATED_INTEGRATIONS_CATALOG) {
      expect(SimulatedProviderSchema.safeParse(entry.provider).success).toBe(
        true,
      );
      expect(entry.simulatedBehavior.length).toBeGreaterThan(10);
      expect(entry.productionEquivalent.length).toBeGreaterThan(10);
    }
  });
});
