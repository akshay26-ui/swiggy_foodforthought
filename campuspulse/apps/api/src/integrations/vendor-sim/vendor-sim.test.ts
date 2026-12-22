import { SIMULATED_VENDOR_LABEL, type RfqPayload } from '@campuspulse/shared';
import { describe, expect, it } from 'vitest';
import {
  generateSimulatedVendorBids,
  type SeededRestaurantInfo,
} from './vendor-sim.js';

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

const SEEDED_RESTAURANTS: SeededRestaurantInfo[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Restaurant A',
    rating: '4.50',
    capacity: 250,
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Restaurant B',
    rating: '4.30',
    capacity: 200,
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Restaurant C',
    rating: '4.60',
    capacity: 180,
  },
  {
    id: '44444444-4444-4444-8444-444444444444',
    name: 'Restaurant D',
    rating: '4.40',
    capacity: 220,
  },
  {
    id: '55555555-5555-4555-8555-555555555555',
    name: 'Restaurant E',
    rating: '4.20',
    capacity: 160,
  },
];

describe('simulated vendor bid engine', () => {
  it('generates 3–5 bids with required demo numbers, labels, and counter-offer scenario', () => {
    const now = new Date('2027-02-15T10:00:00.000Z');
    const bids = generateSimulatedVendorBids(SAMPLE_RFQ, SEEDED_RESTAURANTS, {
      now,
    });

    expect(bids).toHaveLength(5);

    const [restA, restB, restC] = bids;
    // Restaurant A: base ₹160 → 50: ₹150, 100: ₹140, 150: ₹125
    expect(restA?.details.basePrice).toBe(160);
    expect(restA?.tierPrices).toEqual([
      { minParticipants: 1, pricePerMeal: 160 },
      { minParticipants: 50, pricePerMeal: 150 },
      { minParticipants: 100, pricePerMeal: 140 },
      { minParticipants: 150, pricePerMeal: 125 },
    ]);

    // Restaurant B: base ₹150 → 50: ₹145, 100: ₹135, 150: ₹130
    expect(restB?.details.basePrice).toBe(150);
    expect(restB?.tierPrices).toEqual([
      { minParticipants: 1, pricePerMeal: 150 },
      { minParticipants: 50, pricePerMeal: 145 },
      { minParticipants: 100, pricePerMeal: 135 },
      { minParticipants: 150, pricePerMeal: 130 },
    ]);

    // Restaurant C: base ₹180 → 50: ₹155, 100: ₹145, 150: ₹135 with counter-offer
    expect(restC?.details.basePrice).toBe(180);
    expect(restC?.tierPrices).toEqual([
      { minParticipants: 1, pricePerMeal: 180 },
      { minParticipants: 50, pricePerMeal: 155 },
      { minParticipants: 100, pricePerMeal: 145 },
      { minParticipants: 150, pricePerMeal: 135 },
    ]);
    expect(restC?.status).toBe('COUNTERED');
    expect(restC?.details.responseStatus).toBe('COUNTER');
    expect(restC?.details.counterOffer).toMatchObject({
      tier: 150,
      vendorCounterPrice: 142,
      revisedPrice: 135,
      resolution: 'ACCEPTED',
    });

    // Every bid carries simulation metadata, validity, packaging, delivery window, policy
    const expectedValidUntil = new Date('2027-02-16T10:00:00.000Z');
    for (const bid of bids) {
      expect(bid.simulated).toBe(true);
      expect(bid.provider).toBe('SIMULATED_VENDOR_BIDS');
      expect(bid.isSimulated).toBe(true);
      expect(bid.details.label).toBe(SIMULATED_VENDOR_LABEL);
      expect(bid.details.packaging).toBe('sealed individual');
      expect(bid.details.deliveryWindow).toContain('20:45');
      expect(bid.details.substitutionPolicy.length).toBeGreaterThan(5);
      expect(bid.validUntil.toISOString()).toBe(
        expectedValidUntil.toISOString(),
      );
    }
  });

  it('throws when fewer than 3 restaurants are provided', () => {
    expect(() =>
      generateSimulatedVendorBids(SAMPLE_RFQ, SEEDED_RESTAURANTS.slice(0, 2)),
    ).toThrow(/at least 3 restaurants/);
  });
});
