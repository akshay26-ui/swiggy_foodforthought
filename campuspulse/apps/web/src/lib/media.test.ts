import { describe, expect, it } from 'vitest';
import { formatInr, getIdempotencyKey, resolveMealImage } from './media';

describe('web media & helper utilities', () => {
  it('maps meal names deterministically to local food photos', () => {
    expect(resolveMealImage('Masala Dosa Combo', true)).toBe('/images/meal-dosa.jpg');
    expect(resolveMealImage('Hyderabadi Chicken Biryani', false)).toBe('/images/meal-biryani.jpg');
    expect(resolveMealImage('Dal Makhani Combo', true)).toBe('/images/meal-jain.jpg');
    expect(resolveMealImage('Paneer Thali', true)).toBe('/images/meal-thali.jpg');
  });

  it('formats INR prices cleanly', () => {
    expect(formatInr(125)).toBe('₹125');
    expect(formatInr(18750)).toBe('₹18,750');
  });

  it('generates valid idempotency keys within API length constraints (8-128)', () => {
    const k1 = getIdempotencyKey('cp-pay');
    const k2 = getIdempotencyKey('cp-pay');
    expect(k1.length).toBeGreaterThanOrEqual(8);
    expect(k1.length).toBeLessThanOrEqual(128);
    expect(k1).not.toBe(k2);
  });
});
