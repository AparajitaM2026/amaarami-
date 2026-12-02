import { shortsService } from "@/services/shortsService";

/**
 * Short event buffer. Events are batched, flushed every ten seconds and on the
 * way out of the page, so a scroll through twenty clips is a couple of calls —
 * never one request per view.
 */
const MAX_BATCH = 50;
const FLUSH_MS = 10000;

let queue = [];
let timer = null;
let context = { profileId: "", anonymousId: "" };

async function flush() {
  if (!queue.length) return;
  const batch = queue.slice(0, MAX_BATCH);
  queue = queue.slice(batch.length);
  try {
    await shortsService.events({
      batch,
      profile_id: context.profileId,
      anonymous_id: context.anonymousId,
    });
  } catch {
    // A dropped batch is a lost impression, never a broken feed.
  }
}

export function configureShortEvents({ profileId = "", anonymousId = "" }) {
  context = { profileId, anonymousId };
  if (timer) return;
  timer = setInterval(flush, FLUSH_MS);
  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flush();
    });
  }
}

export function trackShort(shortId, event, watchedMs = 0) {
  if (!shortId || !event) return;
  queue.push({ short_id: shortId, event, watched_ms: Math.round(watchedMs) });
  if (queue.length >= MAX_BATCH) flush();
}

export function flushShortEvents() {
  return flush();
}