import { PLAN_PERIOD_MONTHS } from "@/domain/enums";

/**
 * Price display helpers shared by every plan card.
 *
 * Amounts are tax-INCLUSIVE integer minor units: the customer pays exactly the
 * displayed price, so nothing here ever adds tax on top.
 */

export function periodMonths(period) {
  return PLAN_PERIOD_MONTHS[period] ?? 1;
}

/** The whole-minor monthly equivalent of a period price (rounded once). */
export function monthlyEquivalentMinor(amountMinor, period) {
  return Math.round(Number(amountMinor) / periodMonths(period));
}

/** The plan's active monthly price, used as the saving baseline. */
export function findMonthlyPrice(prices) {
  return (prices ?? []).find(
    (price) => price.period === "monthly" && price.is_active !== false,
  ) ?? null;
}

/**
 * Saving of a period against paying the monthly price for the same number of
 * months, in whole %. 12 months at 4999 vs 12 × 499 = 40 % off.
 */
export function savingPercent(price, monthlyPrice) {
  const months = periodMonths(price?.period);
  const monthly = Number(monthlyPrice?.amount_minor);
  if (months === 1 || !monthly) return 0;
  const full = monthly * months;
  if (!full) return 0;
  const saved = 1 - Number(price.amount_minor) / full;
  return saved > 0 ? Math.round(saved * 100) : 0;
}