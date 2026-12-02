/** Labels and formatting shared by the live admin screens. */

export const LIVE_CATEGORY_LABELS = {
  news: "News",
  entertainment: "Entertainment",
  sports: "Sports",
  movies: "Movies",
  music: "Music",
  kids: "Kids",
  religious: "Religious",
  other: "Other",
};

export const STATUS_LABELS = {
  draft: "Draft",
  active: "Active",
  suspended: "Suspended",
  archived: "Archived",
};

export const HEALTH_LABELS = {
  unknown: "Not checked",
  ok: "Healthy",
  degraded: "Degraded",
  down: "Down",
};

/** Contract end: neutral, amber at 30 days or less, red once expired. */
export function contractTone(daysLeft, endIso) {
  if (!endIso) return { label: "No contract", className: "text-ink-subtle" };
  const date = new Date(endIso);
  const formatted = Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
  if (Number(daysLeft) < 0) return { label: `${formatted} · expired`, className: "text-danger" };
  if (Number(daysLeft) <= 30) {
    return { label: `${formatted} · ${daysLeft}d left`, className: "text-warning" };
  }
  return { label: formatted, className: "text-ink-muted" };
}

export function formatSlot(iso, timeZone) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });
}