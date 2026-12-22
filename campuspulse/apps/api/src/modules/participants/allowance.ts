import type { MealAllowanceBreakdown } from '@campuspulse/shared';

/**
 * Computes meal upgrade and amount due on the backend.
 * - When allowance > 0 (organiser-funded allowance model):
 *   meals <= allowance are "Included" (₹0 due); upgrades pay only (price - allowance).
 * - When allowance === 0 (participant-funded model):
 *   participant pays the full meal price.
 */
export function computeMealAllowanceBreakdown(
  mealPrice: number,
  allowance: number,
): MealAllowanceBreakdown {
  const safePrice = Math.max(0, Math.round(mealPrice));
  const safeAllowance = Math.max(0, Math.round(allowance));
  const isIncluded = safePrice <= safeAllowance;
  const upgradeAmount = Math.max(0, safePrice - safeAllowance);
  const amountDue = safeAllowance > 0 ? upgradeAmount : safePrice;

  return {
    mealPrice: safePrice,
    allowance: safeAllowance,
    upgradeAmount,
    isIncluded,
    amountDue,
  };
}
