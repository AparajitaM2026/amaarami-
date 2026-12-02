/**
 * Markets — pricing regions, portable.
 *
 * A market groups countries under one currency and one billing company. The
 * customer's country comes from the GeoProvider; the country → market rule is:
 * the first active non-default market whose `countries` include the country,
 * otherwise the default market. Shared by account_bootstrap, legal, the admin
 * market screens and the public resolver.
 */

export const MARKET_CODE_PATTERN = /^[A-Z][A-Z0-9]{1,11}$/;
export const CURRENCY_PATTERN = /^[A-Z]{3}$/;
export const COUNTRY_PATTERN = /^[A-Z]{2}$/;

/** Seed markets. Billing companies are resolved by name when seeding. */
export const MARKET_SEEDS = [
  {
    code: "GLOBAL",
    name: "Global",
    currency: "USD",
    billing_legal_name: "OTT Arabia FZ-LLC",
    countries: [],
    is_default: true,
    is_active: true,
    sort_order: 1,
  },
  {
    code: "IN",
    name: "India",
    currency: "INR",
    billing_legal_name: "OTT Solutions Private Limited",
    countries: ["IN"],
    is_default: false,
    is_active: true,
    sort_order: 2,
  },
  {
    code: "AE",
    name: "UAE",
    currency: "AED",
    billing_legal_name: "OTT Arabia FZ-LLC",
    countries: ["AE"],
    is_default: false,
    is_active: true,
    sort_order: 3,
  },
];

function asRows(rows) {
  return Array.isArray(rows) ? rows : [];
}

export function normalizeMarketCode(value) {
  return String(value ?? "").trim().toUpperCase();
}

export function normalizeCountryCode(value) {
  return String(value ?? "").trim().toUpperCase();
}

export function activeMarkets(rows) {
  return asRows(rows).filter((row) => row.is_active !== false);
}

/** The one market marked default; the first active market when none is. */
export function defaultMarketOf(rows) {
  const active = activeMarkets(rows);
  return active.find((row) => row.is_default === true) ?? active[0] ?? null;
}

/** The market a country is priced in, or the default market. */
export function resolveMarketForCountry(country, rows) {
  const code = normalizeCountryCode(country);
  if (code) {
    const match = activeMarkets(rows).find(
      (row) => row.is_default !== true && (row.countries ?? []).includes(code),
    );
    if (match) return match;
  }
  return defaultMarketOf(rows);
}

/** The market a code names, or null. */
/**
 * A market's own country, used only to fill an account country that was never
 * recorded: a market that covers exactly one country names it, otherwise the
 * code itself when it is a country code (IN → IN, AE → AE). The default market
 * has no country: it serves everyone else.
 */
export function countryForMarketCode(code, rows) {
  const market = marketByCode(code, rows);
  if (!market) return "";
  const countries = Array.isArray(market.countries) ? market.countries : [];
  if (countries.length === 1) return countries[0];
  const normalized = String(code ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(normalized) ? normalized : "";
}

export function marketByCode(code, rows) {
  const wanted = normalizeMarketCode(code);
  if (!wanted) return null;
  return asRows(rows).find((row) => row.code === wanted) ?? null;
}

/** The other active market already covering any of these countries. */
export function conflictingMarket(countries, rows, ignoreId = null) {
  const wanted = new Set((countries ?? []).map(normalizeCountryCode).filter(Boolean));
  if (!wanted.size) return null;
  return (
    activeMarkets(rows).find(
      (row) =>
        row.id !== ignoreId &&
        row.is_default !== true &&
        (row.countries ?? []).some((code) => wanted.has(normalizeCountryCode(code))),
    ) ?? null
  );
}