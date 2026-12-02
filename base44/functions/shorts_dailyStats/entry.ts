import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createShortsRepository } from "../../shared/shorts.ts";
import { SHORT_EVENT_RETENTION_DAYS, SHORT_FULL_TITLE_WINDOW_MIN } from "../../shared/shorts.ts";

/**
 * shorts_dailyStats — the nightly Shorts roll-up.
 *
 * Reads yesterday's ShortEvent rows into ShortDailyStat, refreshes the counters
 * the admin list shows, counts a full-title play (a play of the linked title
 * within 30 minutes of the click) and drops raw events older than 90 days.
 *
 * Contract: POST /api/v1/internal/jobs/shorts-daily
 * Permission: scheduled (no user) / shorts.approve (manual run)
 */
const DAY = 86400000;

export function dayRange(dateText) {
  const base = dateText ? new Date(`${dateText}T00:00:00.000Z`) : new Date(Date.now() - DAY);
  const start = new Date(base);
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(start.getTime() + DAY);
  return { date: start.toISOString().slice(0, 10), start, end };
}

export async function runShortsDaily(repo, { dateText = "" } = {}) {
  const range = dayRange(dateText);
  const events = await repo.listEvents(
    { created_date: { $gte: range.start.toISOString(), $lt: range.end.toISOString() } },
    { sort: "-created_date", limit: 5000 },
  );

  const byShort = new Map();
  const clicks = [];
  for (const event of events) {
    const entry =
      byShort.get(event.short_id) ?? {
        impressions: 0,
        views: 0,
        completes: 0,
        likes: 0,
        shares: 0,
        clicks: 0,
        ctaClicks: 0,
        plansClicks: 0,
        watchedMs: 0,
      };
    switch (event.event) {
      case "impression":
        entry.impressions += 1;
        break;
      case "view_3s":
        entry.views += 1;
        entry.watchedMs += Number(event.watched_ms ?? 0);
        break;
      case "complete":
        entry.completes += 1;
        break;
      case "like":
        entry.likes += 1;
        break;
      case "share":
        entry.shares += 1;
        break;
      case "full_title_click":
        entry.clicks += 1;
        if (event.profile_id) clicks.push({ profile_id: event.profile_id, short_id: event.short_id, at: Date.parse(event.created_date) });
        break;
      // An original's own button — every target counts as a CTA click.
      case "cta_click":
        entry.ctaClicks += 1;
        break;
      case "plans_click":
        entry.ctaClicks += 1;
        entry.plansClicks += 1;
        break;
      default:
        break;
    }
    byShort.set(event.short_id, entry);
  }

  const shortIds = [...byShort.keys()];
  const shorts = await repo.listShortsByIds(shortIds);
  const shortById = new Map(shorts.map((row) => [row.id, row]));

  // A full-title play: the linked title was watched within 30 minutes of a click.
  const plays = new Map();
  if (clicks.length) {
    const profileIds = [...new Set(clicks.map((row) => row.profile_id))].slice(0, 100);
    for (const profileId of profileIds) {
      const progress = await repo.listProgressByProfile(profileId);
      const watchedAt = new Map(
        progress.map((row) => [row.title_id, Date.parse(row.last_watched_at ?? "") || 0]),
      );
      for (const click of clicks.filter((row) => row.profile_id === profileId)) {
        const titleId = shortById.get(click.short_id)?.linked_title_id;
        const at = titleId ? watchedAt.get(titleId) : null;
        if (!titleId || !at) continue;
        if (at >= click.at && at - click.at <= SHORT_FULL_TITLE_WINDOW_MIN * 60000) {
          plays.set(click.short_id, (plays.get(click.short_id) ?? 0) + 1);
        }
      }
    }
  }

  let written = 0;
  const counters = [];
  for (const [shortId, entry] of byShort) {
    const short = shortById.get(shortId);
    if (!short) continue;
    const durationMs = Math.max(1, Number(short.duration_sec ?? 0) * 1000);
    const payload = {
      short_id: shortId,
      date: range.date,
      impressions: entry.impressions,
      views: entry.views,
      avg_watch_pct: entry.views ? Math.round((entry.watchedMs / entry.views / durationMs) * 1000) / 10 : 0,
      completion_rate: entry.views ? Math.round((entry.completes / entry.views) * 1000) / 10 : 0,
      likes: entry.likes,
      shares: entry.shares,
      full_title_clicks: entry.clicks,
      full_title_plays: plays.get(shortId) ?? 0,
      cta_clicks: entry.ctaClicks,
      plans_clicks: entry.plansClicks,
    };
    const existing = await repo.findStat(shortId, range.date);
    if (existing) await repo.updateStat(existing.id, payload);
    else await repo.createStat(payload);
    written += 1;
    counters.push(shortId);
  }

  // Refresh the counters the list and the dashboard read.
  for (const shortId of new Set(counters)) {
    const rows = await repo.listStatsByShort(shortId);
    const views = rows.reduce((sum, row) => sum + Number(row.views ?? 0), 0);
    const completions = rows.reduce(
      (sum, row) => sum + Math.round((Number(row.completion_rate ?? 0) / 100) * Number(row.views ?? 0)),
      0,
    );
    await repo.updateShort(shortId, {
      views,
      completions,
      likes: rows.reduce((sum, row) => sum + Number(row.likes ?? 0), 0),
      shares: rows.reduce((sum, row) => sum + Number(row.shares ?? 0), 0),
      full_title_clicks: rows.reduce((sum, row) => sum + Number(row.full_title_clicks ?? 0), 0),
    });
  }

  const cutoff = new Date(Date.now() - SHORT_EVENT_RETENTION_DAYS * DAY).toISOString();
  await repo.deleteEventsBefore(cutoff);

  return { date: range.date, events: events.length, shorts_written: written, retention_cutoff: cutoff };
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (user && user.role !== "admin") {
      const assignments = await base44.asServiceRole.entities.StaffRoleAssignment
        .filter({ user_id: user.id }, "-created_date", 20)
        .catch(() => []);
      if (!assignments.length) {
        return Response.json(
          { ok: false, error: { code: "forbidden", message: "This job needs the shorts approve permission." } },
          { status: 403 },
        );
      }
    }
    const body = await readBody(req);
    const data = await runShortsDaily(createShortsRepository(base44), {
      dateText: String(body?.date ?? ""),
    });
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});