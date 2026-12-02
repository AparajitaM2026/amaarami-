/**
 * Field validators shared by forms and services.
 *
 * Each returns `null` when the value is valid, or the i18n key of the message to
 * show (`validation.*` in src/i18n/en.json) when it is not.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_COUNTRY_PATTERN = /^[A-Z]{2}$/;

export function required(value) {
  const empty = value === undefined || value === null || (typeof value === "string" && value.trim() === "");
  return empty ? "validation.required" : null;
}

export function maxLength(value, max) {
  if (typeof value !== "string") return null;
  return value.length > max ? "validation.max_length" : null;
}

export function isEmail(value) {
  return EMAIL_PATTERN.test(String(value ?? "").trim()) ? null : "validation.email";
}

/** Lowercase letters, digits and single hyphens between them: "the-long-night". */
export function isSlug(value) {
  return SLUG_PATTERN.test(String(value ?? "")) ? null : "validation.slug";
}

/** ISO 3166-1 alpha-2, uppercase: "IN", "AE". */
export function isIsoCountry(value) {
  return ISO_COUNTRY_PATTERN.test(String(value ?? "")) ? null : "validation.country";
}

export function isIntegerInRange(value, min, max) {
  const number = Number(value);
  const ok = Number.isInteger(number) && number >= min && number <= max;
  return ok ? null : "validation.integer_range";
}