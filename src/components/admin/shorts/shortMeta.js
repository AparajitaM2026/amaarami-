/** Status → badge variant, shared by the list and the editor. */
export function statusVariant(status) {
  if (status === "published") return "success";
  if (status === "in_review") return "warning";
  if (status === "archived") return "danger";
  return "neutral";
}

/**
 * Rights-end state for a row: expired (red), inside 30 days (amber), else quiet.
 * `label` is the date to show, or an em dash when there is no end date.
 */
export function rightsEndState(iso, nowMs = Date.now()) {
  const at = iso ? new Date(iso).getTime() : NaN;
  if (!Number.isFinite(at)) return { label: "—", tone: "neutral", days: NaN };
  const days = Math.floor((at - nowMs) / 86400000);
  const label = new Date(at).toLocaleDateString("en-GB");
  if (at <= nowMs) return { label, tone: "danger", days };
  if (days <= 30) return { label, tone: "warning", days };
  return { label, tone: "neutral", days };
}

/** "1:05" seconds → mm:ss for the editor. */
export function secondsToClock(total) {
  const value = Math.max(0, Math.round(Number(total) || 0));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}

/** "1:05" → 65 seconds; an unreadable value is 0. */
export function clockToSeconds(text) {
  const match = String(text ?? "").trim().match(/^(\d+):([0-5]?\d)$/);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}