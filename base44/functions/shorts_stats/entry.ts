import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, forbidden, readBody } from "../../shared/accounts.ts";
import { createAuthzRepository, hasPermission } from "../../shared/authz.ts";
import { createShortsRepository } from "../../shared/shorts.ts";

/**
 * shorts_stats — the Analytics tab of one clip, and the dashboard card.
 *
 * Counts come from ShortDailyStat (written by the nightly job) so the numbers
 * on screen are the ones the reports use.
 *
 * Contract: GET /api/v1/admin/shorts/stats
 * Permission: shorts.view
 */
const DAY = 86400000;

function todayUtc(offsetDays = 0) {
  const date = new Date(Date.now() + offsetDays * DAY);
  return date.toISOString().slice(0, 10);
}

function totalsOf(rows) {
  const totals = {
    impressions: 0,
    views: 0,
    likes: 0,
    shares: 0,
    full_title_clicks: 0,
    full_title_plays: 0,
    cta_clicks: 0,
    plans_clicks: 0,
    completions: 0,
    watch_weighted: 0,
  };
  for (const row of rows) {
    const views = Number(row.views ?? 0);
    totals.impressions += Number(row.impressions ?? 0);
    totals.views += views;
    totals.likes += Number(row.likes ?? 0);
    totals.shares += Number(row.shares ?? 0);
    totals.full_title_clicks += Number(row.full_title_clicks ?? 0);
    totals.full_title_plays += Number(row.full_title_plays ?? 0);
    totals.cta_clicks += Number(row.cta_clicks ?? 0);
    totals.plans_clicks += Number(row.plans_clicks ?? 0);
    totals.completions += Math.round((Number(row.completion_rate ?? 0) / 100) * views);
    totals.watch_weighted += Number(row.avg_watch_pct ?? 0) * views;
  }
  return {
    impressions: totals.impressions,
    views: totals.views,
    likes: totals.likes,
    shares: totals.shares,
    full_title_clicks: totals.full_title_clicks,
    full_title_plays: totals.full_title_plays,
    cta_clicks: totals.cta_clicks,
    plans_clicks: totals.plans_clicks,
    avg_watch_pct: totals.views ? Math.round((totals.watch_weighted / totals.views) * 10) / 10 : 0,
    completion_rate: totals.views ? Math.round((totals.completions / totals.views) * 1000) / 10 : 0,
    click_through_rate: totals.views ? Math.round((totals.full_title_clicks / totals.views) * 1000) / 10 : 0,
    cta_rate: totals.views ? Math.round((totals.cta_clicks / totals.views) * 1000) / 10 : 0,
    conversion_rate: totals.full_title_clicks
      ? Math.round((totals.full_title_plays / totals.full_title_clicks) * 1000) / 10
      : 0,
  };
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user?.id) {
      return Response.json(
        { ok: false, error: { code: "unauthenticated", message: "Sign in to continue." } },
        { status: 401 },
      );
    }
    const authzRepo = createAuthzRepository(base44);
    if (!(await hasPermission(authzRepo, user, "shorts", "view"))) {
      throw forbidden("This needs the shorts · view permission.");
    }

    const url = new URL(req.url);
    const body = await readBody(req);
    const shortId = String(body?.short_id ?? url.searchParams.get("short_id") ?? "");
    const days = Math.min(90, Math.max(7, Number(body?.period_days ?? url.searchParams.get("period_days")) || 30));
    const repo = createShortsRepository(base44);

    if (shortId) {
      const short = await repo.getShort(shortId);
      if (!short) throw forbidden("That clip does not exist.");
      const from = todayUtc(-(days - 1));
      const rows = await repo.listStatsByShort(short.id, from);
      const series = rows
        .sort((left, right) => String(left.date).localeCompare(String(right.date)))
        .map((row) => ({
          date: row.date,
          impressions: Number(row.impressions ?? 0),
          views: Number(row.views ?? 0),
          completion_rate: Number(row.completion_rate ?? 0),
          full_title_clicks: Number(row.full_title_clicks ?? 0),
        }));
      return Response.json({
        ok: true,
        data: {
          short_id: short.id,
          short_type: short.short_type === "original" ? "original" : "clip",
          period_days: days,
          totals: totalsOf(rows),
          series,
        },
      });
    }

    // Dashboard card: top clips by views, with the click-through into the title.
    const from = todayUtc(-6);
    const stats = await repo.listStatsSince(from, 2000);
    const byShort = new Map();
    for (const row of stats) {
      const entry = byShort.get(row.short_id) ?? [];
      entry.push(row);
      byShort.set(row.short_id, entry);
    }
    const ranked = [...byShort.entries()]
      .map(([id, rows]) => ({ short_id: id, ...totalsOf(rows) }))
      .sort((left, right) => right.views - left.views);
    const shorts = await repo.listShortsByIds(ranked.map((row) => row.short_id));
    const shortById = new Map(shorts.map((row) => [row.id, row]));
    const wantedType = ["clip", "original"].includes(String(body?.short_type ?? ""))
      ? String(body.short_type)
      : "";
    const items = ranked
      .filter((row) => shortById.has(row.short_id))
      .filter(
        (row) => !wantedType || (shortById.get(row.short_id).short_type ?? "clip") === wantedType,
      )
      .slice(0, 5)
      .map((row) => {
        const short = shortById.get(row.short_id);
        return {
          ...row,
          title: short.title,
          short_type: short.short_type === "original" ? "original" : "clip",
        };
      });
    return Response.json({
      ok: true,
      data: {
        period_days: 7,
        items,
      },
    });
  } catch (error) {
    return failureResponse(error);
  }
});