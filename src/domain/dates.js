import { AppError } from "@/domain/errors";

/**
 * Dates are stored as UTC ISO-8601 strings and shown in the visitor's local
 * time zone. Nothing in the app stores a Date object or a local-time string.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** The current instant as a UTC ISO-8601 string. */
export function nowUtcIso() {
  return new Date().toISOString();
}

const HAS_ZONE = /(?:z|[+-]\d{2}:?\d{2})$/i;

/**
 * Milliseconds for an ISO string, reading a timestamp with no zone suffix as
 * UTC. Base44's own record fields (created_date, updated_date) are UTC but
 * carry no "Z", and Date.parse would otherwise read them as local time.
 */
export function toInstant(iso) {
  if (typeof iso !== "string") return Number.NaN;
  const trimmed = iso.trim();
  if (!trimmed) return Number.NaN;
  const withT = trimmed.includes("T") ? trimmed : trimmed.replace(" ", "T");
  const normalized = HAS_ZONE.test(withT) ? withT : `${withT}Z`;
  return Date.parse(normalized);
}

/**
 * formatLocal("2026-11-06T11:40:00.000Z") → "6 Nov 2026, 5:10 pm" in the
 * visitor's locale and time zone. Empty string when the input is not a date.
 */
export function formatLocal(iso, { dateStyle = "medium", timeStyle = "short", locale } = {}) {
  const time = toInstant(iso);
  if (!Number.isFinite(time)) return "";
  // timeStyle: null asks for the date alone.
  return new Intl.DateTimeFormat(locale, timeStyle ? { dateStyle, timeStyle } : { dateStyle }).format(
    new Date(time),
  );
}

/**
 * The value a <input type="datetime-local"> needs for an instant, in the
 * visitor's own zone: formatLocal's counterpart for date fields.
 * toLocalInputValue("2026-11-06T05:35:00") → "2026-11-06T11:05".
 */
export function toLocalInputValue(iso) {
  const time = toInstant(iso);
  if (!Number.isFinite(time)) return "";
  const date = new Date(time);
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

/**
 * The date part of a coming-soon label: "16 Nov". When the release is today or
 * tomorrow the time is added, because then it matters.
 */
export function formatComingLabel(iso, locale) {
  const time = toInstant(iso);
  if (!Number.isFinite(time)) return "";
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const soon = time >= startOfToday && time < startOfToday + 2 * DAY_MS;
  return new Intl.DateTimeFormat(
    locale,
    soon
      ? { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }
      : { day: "numeric", month: "short" },
  ).format(new Date(time));
}

/** True when `iso` is a valid instant earlier than now. Invalid input is false. */
export function isPast(iso) {
  const time = toInstant(iso);
  return Number.isFinite(time) ? time < Date.now() : false;
}

/** addDaysUtc("2026-11-06T00:00:00.000Z", 30) → UTC ISO 30 days later. */
export function addDaysUtc(iso, days) {
  const time = Date.parse(iso);
  if (!Number.isFinite(time) || !Number.isInteger(days)) {
    throw new AppError("validation", "addDaysUtc expects an ISO date and an integer day count.", {
      iso,
      days,
    });
  }
  return new Date(time + days * DAY_MS).toISOString();
}

/** Seconds → "5:04" / "1:12:30", for the player and progress labels. */
export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  const pad = (value) => String(value).padStart(2, "0");
  return hours ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${minutes}:${pad(rest)}`;
}