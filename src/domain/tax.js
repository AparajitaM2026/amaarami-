import { t } from "@/i18n";

/**
 * Tax shown inside a tax-inclusive price. Tax is never added on top of an
 * amount_minor: it is always taken OUT of it, with integer arithmetic.
 */

/** A rule that is not a real tax yet — the seed's "Tax – to be confirmed". */
export function isPlaceholderTax(tax) {
  const name = String(tax?.tax_name ?? "").trim();
  if (!name) return true;
  return /to be confirmed/i.test(name);
}

/** tax_minor = round(amount × rate_bps / (10000 + rate_bps)). */
export function taxFromInclusive(amountMinor, rateBps) {
  const amount = Math.max(0, Math.round(Number(amountMinor) || 0));
  const rate = Math.max(0, Math.round(Number(rateBps) || 0));
  if (!rate) return 0;
  return Math.round((amount * rate) / (10000 + rate));
}

/** 1800 → "18", 500 → "5", 725 → "7.25". */
export function formatTaxRate(rateBps) {
  const rate = Number(rateBps) || 0;
  return rate % 100 === 0 ? String(rate / 100) : (rate / 100).toFixed(2);
}

/** "GST included" / "VAT included", or the honest generic line. */
export function includedTaxLabel(tax) {
  if (isPlaceholderTax(tax)) return t("billing.tax_included_generic");
  return t("billing.tax_included", { tax: String(tax.tax_name).trim() });
}