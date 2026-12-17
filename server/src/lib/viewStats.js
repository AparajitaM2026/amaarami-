import { adminStore } from "./adminStore.js";

/**
 * Daily viewing totals for the dashboard: plays and watched seconds, per film
 * and per live channel. Nothing personal is kept. Counted in memory and written
 * once a minute, so a busy evening does not rewrite the store on every beat.
 */
const KEEP_DAYS = 400;
const FLUSH_MS = 60 * 1000;

let dirty = false;

export const dayKey = (date = new Date()) => date.toISOString().slice(0, 10);

function store() {
  const current = adminStore.data.view_stats;
  if (!current || Array.isArray(current)) adminStore.data.view_stats = {};
  return adminStore.data.view_stats;
}

function today() {
  const days = store();
  const key = dayKey();
  days[key] ||= { plays: 0, seconds: 0, live_plays: 0, live_seconds: 0, titles: {}, channels: {} };
  return days[key];
}

/** Adds to today's totals. `kind` is "title" or "channel". */
export function countView(kind, id, { plays = 0, seconds = 0 }) {
  if (!id || (!plays && seconds <= 0)) return;
  const day = today();
  const live = kind === "channel";
  const group = live ? day.channels : day.titles;
  group[id] ||= { plays: 0, seconds: 0 };
  group[id].plays += plays;
  group[id].seconds += seconds;
  day[live ? "live_plays" : "plays"] += plays;
  day[live ? "live_seconds" : "seconds"] += seconds;
  dirty = true;
}

/** The last `count` days, oldest first, with empty days filled in. */
export function viewDays(count) {
  const days = store();
  return Array.from({ length: count }, (_, index) => {
    const day = dayKey(new Date(Date.now() - (count - 1 - index) * 86400000));
    return { day, plays: 0, seconds: 0, live_plays: 0, live_seconds: 0, titles: {}, channels: {}, ...days[day] };
  });
}

/** The first day with a recorded view, or null. */
export const countingSince = () => Object.keys(store()).sort()[0] || null;

/** Sums one group over the given days → [{ id, plays, seconds }], most plays first. */
export function rankViews(days, group) {
  const totals = new Map();
  for (const day of days) {
    for (const [id, row] of Object.entries(day[group] || {})) {
      const sum = totals.get(id) || { id, plays: 0, seconds: 0 };
      sum.plays += row.plays;
      sum.seconds += row.seconds;
      totals.set(id, sum);
    }
  }
  return [...totals.values()].sort((a, b) => b.plays - a.plays || b.seconds - a.seconds);
}

export function flushViewStats() {
  if (!dirty) return;
  dirty = false;
  const days = store();
  for (const key of Object.keys(days).sort().slice(0, -KEEP_DAYS)) delete days[key];
  adminStore.save();
}

setInterval(flushViewStats, FLUSH_MS).unref();
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    flushViewStats();
    process.exit(0);
  });
}
