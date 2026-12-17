import { prisma } from "./prisma.js";
import { adminStore } from "./adminStore.js";

const TIMEOUT_MS = 8000;
const SLOW_MS = 4000;
const KEEP_CHECKS = 20;

/** Fetches a stream's playlist the way a player does. → { result, http_status, latency_ms, message } */
export async function probeStream(url) {
  if (!/^https?:\/\//i.test(String(url || ""))) {
    return { result: "down", http_status: 0, latency_ms: 0, message: "Not a web address." };
  }
  const started = Date.now();
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), redirect: "follow" });
    const latency_ms = Date.now() - started;
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      return { result: "down", http_status: response.status, latency_ms, message: "The stream server refused the request." };
    }
    const text = /\.mp4(\?|$)/i.test(url) ? "#EXTM3U" : (await response.text()).slice(0, 2000);
    if (!text.trimStart().startsWith("#EXTM3U")) {
      return { result: "down", http_status: response.status, latency_ms, message: "The address does not return an HLS playlist." };
    }
    if (url.startsWith("http:")) {
      return { result: "degraded", http_status: response.status, latency_ms, message: "Browsers block http:// streams on a secure site. Use https://." };
    }
    return {
      result: latency_ms > SLOW_MS ? "degraded" : "ok",
      http_status: response.status,
      latency_ms,
      message: latency_ms > SLOW_MS ? "The stream answers slowly." : "",
    };
  } catch (err) {
    const message = err.name === "TimeoutError" ? "The stream server did not answer in time." : "The stream server could not be reached.";
    return { result: "down", http_status: 0, latency_ms: Date.now() - started, message };
  }
}

export function healthOf(channelId) {
  const map = adminStore.data.live_health || {};
  return map[channelId] || { checks: [] };
}

/** Checks the given channel, or every active one, and keeps the history. */
export async function checkChannels(channelId) {
  const channels = await prisma.liveChannel.findMany({
    where: channelId ? { id: String(channelId) } : { is_active: true },
  });
  const checked_at = new Date().toISOString();
  const results = await Promise.all(
    channels.map(async (channel) => ({
      id: `${channel.id}_${Date.now()}`,
      channel_id: channel.id,
      name: channel.name,
      checked_at,
      ...(await probeStream(channel.stream_url)),
    })),
  );
  const map = { ...(adminStore.data.live_health || {}) };
  for (const row of results) {
    map[row.channel_id] = { checks: [row, ...(map[row.channel_id]?.checks || [])].slice(0, KEEP_CHECKS) };
  }
  if (results.length) adminStore.set("live_health", map);
  return { checked_at, count: results.length, results };
}
