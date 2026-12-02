import { AppError } from "@/domain/errors";

/**
 * Money is always an integer amount in minor units plus an ISO 4217 currency.
 * Any ISO 4217 code is valid: most currencies use two minor digits, and the
 * handful of exceptions are listed below.
 *
 * No user-entered decimal ever passes through float arithmetic: `toMinor` works
 * on the decimal string, `fromMinor` on the integer.
 */

const DECIMAL_UNITS = { JPY: 0, KRW: 0, VND: 0, CLP: 0, ISK: 0, HUF: 0, KWD: 3, BHD: 3, OMR: 3 };
const DECIMAL_PATTERN = /^-?\d+(?:\.\d{1,2})?$/;

/** Minor digits for a currency (2 for every currency we sell in). */
export function minorUnits(currency) {
  return DECIMAL_UNITS[currency] ?? 2;
}

let formatterCache = new Map();

/**
 * "INR 1,299.00" for 129900 minor units, in the visitor's locale.
 * Display only — never re-parse the output.
 */
export function formatMoney(amountMinor, currency, locale) {
  const digits = minorUnits(currency);
  const value = Number(fromMinor(amountMinor));
  const cacheKey = `${locale || "default"}|${currency}|${digits}`;
  let formatter = formatterCache.get(cacheKey);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    formatterCache.set(cacheKey, formatter);
  }
  return formatter.format(value);
}

const priceFormatterCache = new Map();

/**
 * "₹149" for 14900, "$4.99" for 499 — decimals only when the amount needs them.
 * Display only; the underlying amount is always the integer minor unit.
 */
export function formatPrice(amountMinor, currency, locale) {
  const digits = minorUnits(currency);
  const factor = 10 ** digits;
  const whole = Number(amountMinor) % factor === 0;
  const fractionDigits = whole ? 0 : digits;
  const cacheKey = `price|${locale || "default"}|${currency}|${fractionDigits}`;
  let formatter = priceFormatterCache.get(cacheKey);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    });
    priceFormatterCache.set(cacheKey, formatter);
  }
  return formatter.format(Number(fromMinor(amountMinor)));
}

/**
 * "1299.5" → 129950. Accepts at most two decimal places.
 * Throws AppError("validation") on anything else.
 */
export function toMinor(decimalString) {
  const raw = typeof decimalString === "number" ? String(decimalString) : String(decimalString ?? "").trim();
  if (!DECIMAL_PATTERN.test(raw)) {
    throw new AppError("validation", `"${raw}" is not a valid decimal amount.`, { value: raw });
  }
  const negative = raw.startsWith("-");
  const unsigned = negative ? raw.slice(1) : raw;
  const [whole, fraction = ""] = unsigned.split(".");
  const padded = `${fraction}00`.slice(0, 2);
  const value = Number(`${whole}${padded}`);
  if (!Number.isSafeInteger(value)) {
    throw new AppError("validation", "Amount is too large to represent.", { value: raw });
  }
  return negative ? -value : value;
}

/** 129950 → "1299.50". String arithmetic, so no float rounding creeps in. */
export function fromMinor(integer) {
  let value = Number(integer);
  if (!Number.isSafeInteger(value)) {
    value = 0;
  }
  const negative = value < 0;
  const digits = String(Math.abs(value)).padStart(3, "0");
  const whole = digits.slice(0, -2);
  const fraction = digits.slice(-2);
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}