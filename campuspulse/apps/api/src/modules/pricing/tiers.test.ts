import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DEMO_TIERS,
  finalBatchPrice,
  getTier,
  type PricingTier,
} from './tiers.js';

describe('pricing tiers engine', () => {
  it.each([
    {
      lockedCount: 0,
      tierName: 'Base (1–49)',
      pricePerMeal: 160,
      nextTierAt: 50,
      nextTierPrice: 150,
      metersToNext: 50,
    },
    {
      lockedCount: 1,
      tierName: 'Base (1–49)',
      pricePerMeal: 160,
      nextTierAt: 50,
      nextTierPrice: 150,
      metersToNext: 49,
    },
    {
      lockedCount: 49,
      tierName: 'Base (1–49)',
      pricePerMeal: 160,
      nextTierAt: 50,
      nextTierPrice: 150,
      metersToNext: 1,
    },
    {
      lockedCount: 50,
      tierName: 'Tier 50 (50–99)',
      pricePerMeal: 150,
      nextTierAt: 100,
      nextTierPrice: 140,
      metersToNext: 50,
    },
    {
      lockedCount: 99,
      tierName: 'Tier 50 (50–99)',
      pricePerMeal: 150,
      nextTierAt: 100,
      nextTierPrice: 140,
      metersToNext: 1,
    },
    {
      lockedCount: 100,
      tierName: 'Tier 100 (100–149)',
      pricePerMeal: 140,
      nextTierAt: 150,
      nextTierPrice: 125,
      metersToNext: 50,
    },
    {
      lockedCount: 149,
      tierName: 'Tier 100 (100–149)',
      pricePerMeal: 140,
      nextTierAt: 150,
      nextTierPrice: 125,
      metersToNext: 1,
    },
    {
      lockedCount: 150,
      tierName: 'Tier 150 (150+)',
      pricePerMeal: 125,
      nextTierAt: null,
      nextTierPrice: null,
      metersToNext: 0,
    },
    {
      lockedCount: 151,
      tierName: 'Tier 150 (150+)',
      pricePerMeal: 125,
      nextTierAt: null,
      nextTierPrice: null,
      metersToNext: 0,
    },
  ])(
    'resolves boundary lockedCount=$lockedCount accurately',
    ({
      lockedCount,
      tierName,
      pricePerMeal,
      nextTierAt,
      nextTierPrice,
      metersToNext,
    }) => {
      expect(getTier(lockedCount, DEFAULT_DEMO_TIERS)).toEqual({
        tierName,
        pricePerMeal,
        nextTierAt,
        nextTierPrice,
        metersToNext,
      });
    },
  );

  it('applies retrospective achieved tier price across the entire batch', () => {
    expect(finalBatchPrice(0, DEFAULT_DEMO_TIERS)).toEqual({
      tierName: 'Base (1–49)',
      unitPrice: 160,
      lockedCount: 0,
      totalBatchPrice: 0,
    });
    expect(finalBatchPrice(49, DEFAULT_DEMO_TIERS)).toEqual({
      tierName: 'Base (1–49)',
      unitPrice: 160,
      lockedCount: 49,
      totalBatchPrice: 49 * 160,
    });
    expect(finalBatchPrice(50, DEFAULT_DEMO_TIERS)).toEqual({
      tierName: 'Tier 50 (50–99)',
      unitPrice: 150,
      lockedCount: 50,
      totalBatchPrice: 50 * 150,
    });
    expect(finalBatchPrice(100, DEFAULT_DEMO_TIERS)).toEqual({
      tierName: 'Tier 100 (100–149)',
      unitPrice: 140,
      lockedCount: 100,
      totalBatchPrice: 100 * 140,
    });
    expect(finalBatchPrice(150, DEFAULT_DEMO_TIERS)).toEqual({
      tierName: 'Tier 150 (150+)',
      unitPrice: 125,
      lockedCount: 150,
      totalBatchPrice: 150 * 125,
    });
    expect(finalBatchPrice(151, DEFAULT_DEMO_TIERS)).toEqual({
      tierName: 'Tier 150 (150+)',
      unitPrice: 125,
      lockedCount: 151,
      totalBatchPrice: 151 * 125,
    });
  });

  it('handles unsorted custom tiers and rejects invalid inputs', () => {
    const unsorted: PricingTier[] = [
      { tierName: 'Bulk', minParticipants: 100, pricePerMeal: 110 },
      { tierName: 'Starter', minParticipants: 1, pricePerMeal: 150 },
    ];
    expect(getTier(50, unsorted)).toEqual({
      tierName: 'Starter',
      pricePerMeal: 150,
      nextTierAt: 100,
      nextTierPrice: 110,
      metersToNext: 50,
    });
    expect(getTier(120, unsorted)).toEqual({
      tierName: 'Bulk',
      pricePerMeal: 110,
      nextTierAt: null,
      nextTierPrice: null,
      metersToNext: 0,
    });

    expect(() => getTier(-1, DEFAULT_DEMO_TIERS)).toThrow(/non-negative/);
    expect(() => getTier(10, [])).toThrow(/At least one pricing tier/);
  });
});
