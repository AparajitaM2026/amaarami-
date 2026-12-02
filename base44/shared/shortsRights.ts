/**
 * Original Shorts — the rights clock. Portable: no Base44 import, so the daily
 * job and any Node.js runner share the same rules.
 *
 * 30 and 7 days before an original's rights end, the people who can publish
 * Shorts are told once. The day the rights run out, the Short is archived.
 */
import { toMs } from "./billing.ts";

const DAY_MS = 86400000;

export const SHORTS_RIGHTS_TEMPLATE = "shorts.rights_expiry";
export const SHORTS_RIGHTS_BUCKETS = Object.freeze([30, 7]);

/** Whole days until the rights end; NaN when there is no end date. */
export function daysUntilRightsEnd(short, nowIso) {
  const end = toMs(short?.rights_end);
  if (!Number.isFinite(end)) return NaN;
  return Math.floor((end - toMs(nowIso)) / DAY_MS);
}

/** Originals whose rights end inside the 30- or 7-day window. */
export function dueRightsNotices(shorts, nowIso) {
  const due = [];
  for (const short of shorts ?? []) {
    if (short?.short_type !== "original") continue;
    if (short.status === "archived") continue;
    const daysLeft = daysUntilRightsEnd(short, nowIso);
    if (!Number.isFinite(daysLeft) || daysLeft < 0) continue;
    const bucket = [...SHORTS_RIGHTS_BUCKETS].sort((left, right) => left - right).find((value) => daysLeft <= value);
    if (!bucket) continue;
    due.push({ short, days: bucket, days_left: daysLeft });
  }
  return due;
}

/** Published originals whose rights have run out and must come down. */
export function expiredOriginals(shorts, nowIso) {
  const now = toMs(nowIso);
  return (shorts ?? []).filter((short) => {
    if (short?.short_type !== "original" || short.status !== "published") return false;
    const end = toMs(short.rights_end);
    return Number.isFinite(end) && end <= now;
  });
}

/** The simulated email one reminder sends. */
export function rightsMessage(short, recipient, days, daysLeft) {
  const endsOn = String(short.rights_end ?? "").slice(0, 10);
  const unit = days === 1 ? "day" : "days";
  const subject = `Rights ending in ${days} ${unit}: ${short.title}`;
  const body =
    `"${short.title}" loses its rights in ${days} ${unit}.\n\n` +
    `Short: ${short.title}\n` +
    `Ends: ${endsOn}\n` +
    (daysLeft < days ? `Days left: ${daysLeft}\n` : "");
  return {
    channel: "email",
    recipient: recipient.email,
    template_code: SHORTS_RIGHTS_TEMPLATE,
    payload: {
      subject,
      body,
      dedupe_key: `${short.id}:${days}:${recipient.id}`,
      variables: {
        days,
        days_left: daysLeft,
        short_id: short.id,
        title: short.title,
        ends_on: endsOn,
      },
    },
    status: "simulated",
    provider: "simulator",
    provider_message_id: `sim_${crypto.randomUUID()}`,
    is_simulated: true,
  };
}

export default dueRightsNotices;