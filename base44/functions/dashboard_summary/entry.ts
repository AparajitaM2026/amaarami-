import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { num, toMs } from "../../shared/billing.ts";
import { createLiveRepository, liveDashboard } from "../../shared/live.ts";
import {
  activeDiscountByAccount,
  churnMoment,
  createAnalyticsRepository,
  dayEnd,
  dayKey,
  dayStart,
  entitledAt,
  monthlyEquivalent,
  rangeDays,
  revenueByMarket,
  seriesByDay,
  titleTotals,
} from "../../shared/analytics.ts";

/** Per-currency rows, seeded so a known currency reads 0 instead of "—". */
function currencyRows(map, seed = []) {
  const merged = new Map(map);
  for (const currency of seed) if (currency && !merged.has(currency)) merged.set(currency, 0);
  return [...merged.entries()]
    .map(([currency, value]) => ({ currency, value }))
    .sort((left, right) => right.value - left.value);
}

/**
 * dashboard_summary — the admin dashboard: KPIs, charts, top titles and alerts.
 * Every figure is read from DailyMetricSnapshot plus today's live counts, and is
 * never added across currencies.
 *
 * Contract: GET /api/v1/admin/dashboard?days=&market_code=&include_simulated=
 * Permission: dashboard.view
 */

const DAY_MS = 24 * 60 * 60 * 1000;

// ===== LOGIC (portable) =====
export async function dashboardSummary(repo, input, liveRepo = null) {
  const includeSimulated = input?.include_simulated === true;
  const range = rangeDays(input?.days ?? 30);
  const marketCode = String(input?.market_code ?? "").toUpperCase();
  const nowMs = Date.now();

  const [
    metricsRaw,
    titleStatsRaw,
    subscriptions,
    prices,
    accounts,
    profiles,
    transactions,
    redemptions,
    sessions,
    progress,
    licences,
    titles,
    events,
    requests,
  ] = await Promise.all([
    repo.listMetrics(range.from, range.to),
    repo.listTitleStats(new Date(nowMs - 7 * DAY_MS).toISOString().slice(0, 10), range.to),
    repo.listSubscriptions(),
    repo.listPrices(),
    repo.listAccounts(),
    repo.listProfiles(),
    repo.listTransactions(),
    repo.listRedemptions(),
    repo.listSessions(),
    repo.listProgress(),
    repo.listLicenceWindows(),
    repo.listTitles(),
    repo.listIntegrationEvents(),
    repo.listDataRequests(),
  ]);

  const priceById = new Map(prices.map((row) => [row.id, row]));
  const accountById = new Map(accounts.map((row) => [row.id, row]));
  const accountByProfile = new Map(profiles.map((row) => [row.id, row.account_id]));
  const discountByAccount = activeDiscountByAccount(redemptions);
  const inMarket = (code) => !marketCode || String(code ?? "").toUpperCase() === marketCode;
  const simulatedByAccount = new Map(
    subscriptions.map((row) => [row.account_id, row.is_simulated !== false]),
  );
  const keepsAccount = (accountId) =>
    includeSimulated || simulatedByAccount.get(accountId) === false;

  // Snapshots: only the variant and market the toggle asks for.
  const metrics = metricsRaw
    .filter((row) => row.includes_simulated === includeSimulated)
    .filter((row) => inMarket(row.market_code));
  const titleStats = titleStatsRaw.filter((row) => inMarket(row.market_code));

  // Subscriptions in scope: market comes from the price, else the account.
  const liveSubs = subscriptions
    .filter((row) => includeSimulated || row.is_simulated === false)
    .map((row) => {
      const price = priceById.get(row.plan_price_id) ?? null;
      const account = accountById.get(row.account_id) ?? null;
      return {
        row,
        price,
        market: String(price?.market_code || account?.market_code || ""),
        currency: price?.currency || account?.currency || "",
      };
    })
    .filter((view) => inMarket(view.market));

  const entitledNow = liveSubs.filter((view) => entitledAt(view.row, nowMs));
  const rangeStartMs = toMs(dayStart(range.from));
  const rangeEndMs = toMs(dayEnd(range.to));
  const inRange = (value) => {
    const at = toMs(value);
    return Number.isFinite(at) && at >= rangeStartMs && at < rangeEndMs;
  };

  // A currency the market trades in always gets a row, so a zero reads as 0.
  const seedCurrencies = accounts
    .filter((row) => inMarket(row.market_code))
    .map((row) => row.currency)
    .filter(Boolean);

  const active = entitledNow.length;
  const trials = entitledNow.filter((view) => view.row.status === "trialing").length;
  const newSubs = liveSubs.filter((view) => inRange(view.row.created_date)).length;
  const churned = liveSubs.filter((view) => inRange(churnMoment(view.row))).length;
  const churnRate = active + churned > 0 ? Math.round((churned / (active + churned)) * 1000) / 10 : 0;

  // MRR: paid, active subscriptions only — never trials, comps or one currency
  // added to another. One Account counts once: its latest subscription wins.
  const chargedSubIds = new Set(
    transactions.filter((row) => row.status === "succeeded").map((row) => row.subscription_id),
  );
  const mrrSubByAccount = new Map();
  for (const view of liveSubs) {
    if (view.row.status !== "active") continue;
    const account = accountById.get(view.row.account_id) ?? null;
    if (["suspended", "closed", "merged"].includes(String(account?.status ?? "active"))) continue;
    if (num(view.price?.amount_minor) <= 0) continue;
    // A complimentary grant, or a subscription that never charged, is not revenue.
    if (["admin", "gift"].includes(String(view.row.source ?? "web"))) continue;
    if (!chargedSubIds.has(view.row.id)) continue;
    const seen = mrrSubByAccount.get(view.row.account_id);
    if (seen) {
      console.warn(
        `[dashboard] account ${view.row.account_id} has more than one active subscription; using the latest.`,
      );
      if (String(view.row.created_date ?? "") < String(seen.row.created_date ?? "")) continue;
    }
    mrrSubByAccount.set(view.row.account_id, view);
  }

  const mrrByCurrency = new Map();
  for (const view of mrrSubByAccount.values()) {
    const currency = String(view.currency ?? "");
    if (!currency) continue;
    const discount = discountByAccount.get(view.row.account_id) ?? 0;
    const net = Math.max(0, num(view.price?.amount_minor) - discount);
    mrrByCurrency.set(
      currency,
      (mrrByCurrency.get(currency) ?? 0) + monthlyEquivalent(net, view.price?.period),
    );
  }
  const mrr = currencyRows(mrrByCurrency, seedCurrencies);

  // Revenue: succeeded charges minus refunds inside the period.
  const revenueByCurrency = new Map();
  for (const row of transactions) {
    if (!includeSimulated && row.is_simulated !== false) continue;
    if (row.status !== "succeeded") continue;
    if (!inRange(row.occurred_at || row.created_date)) continue;
    const account = accountById.get(row.account_id) ?? null;
    if (!inMarket(account?.market_code)) continue;
    const currency = String(row.currency || account?.currency || "");
    if (!currency) continue;
    const amount = num(row.amount_minor) * (row.txn_type === "refund" ? -1 : 1);
    revenueByCurrency.set(currency, (revenueByCurrency.get(currency) ?? 0) + amount);
  }
  const revenue = currencyRows(revenueByCurrency, seedCurrencies);

  const dayKeys = range.days;
  const activeSeries = seriesByDay(metrics, "active_subs", dayKeys);

  // Top titles by plays: whole numbers, highest first, never a zero row.
  const topTitles = [...titleTotals(titleStats, { limit: 20 })]
    .filter((row) => num(row.plays) > 0)
    .sort((left, right) => right.plays - left.plays)
    .slice(0, 10);
  const titleById = new Map(titles.map((row) => [row.id, row]));

  // Plays today: sessions that started today (UTC day).
  const todayStartMs = toMs(dayStart(dayKey(nowMs)));
  const todayEndMs = toMs(dayEnd(dayKey(nowMs)));
  const playsToday = sessions.filter((row) => {
    const at = toMs(row.started_at);
    if (!Number.isFinite(at) || at < todayStartMs || at >= todayEndMs) return false;
    if (!keepsAccount(row.account_id)) return false;
    return inMarket(accountById.get(row.account_id)?.market_code);
  }).length;

  // Watch hours: everything watched in the last seven days.
  const weekStartMs = nowMs - 7 * DAY_MS;
  const watchSeconds7 = progress.reduce((total, row) => {
    const at = toMs(row.last_watched_at);
    if (!Number.isFinite(at) || at < weekStartMs) return total;
    const account = accountById.get(accountByProfile.get(row.profile_id)) ?? null;
    if (!account || !keepsAccount(account.id) || !inMarket(account.market_code)) return total;
    const seconds = Math.min(num(row.position_sec), num(row.duration_sec) || num(row.position_sec));
    return total + Math.max(0, seconds);
  }, 0);

  const windowEnd = new Map();
  for (const row of licences) {
    const end = toMs(row.end_at);
    if (!Number.isFinite(end)) continue;
    const previous = windowEnd.get(row.title_id) ?? 0;
    if (end > previous) windowEnd.set(row.title_id, end);
  }
  const published = titles.filter((row) => row.status === "published");
  const expiringSoon = [...windowEnd.values()].filter(
    (end) => end > nowMs && end - nowMs <= 30 * DAY_MS,
  ).length;
  const unlicensed = published.filter((row) => {
    const end = windowEnd.get(row.id);
    return !end || end < nowMs;
  }).length;

  const failedEvents24h = events.filter((row) => {
    const at = toMs(row.created_date);
    return (
      String(row.processing_status ?? "") === "failed" && Number.isFinite(at) && nowMs - at <= DAY_MS
    );
  }).length;

  const openRequests = requests.filter((row) => ["open", "in_progress"].includes(row.status));
  const dueSoon = openRequests.filter((row) => {
    const due = toMs(row.due_at);
    return Number.isFinite(due) && due - nowMs <= 7 * DAY_MS;
  }).length;

  return {
    range,
    include_simulated: includeSimulated,
    market_code: marketCode,
    has_snapshots: metricsRaw.length > 0,
    kpis: {
      active_subs: active,
      trials,
      new_subs: newSubs,
      churned,
      churn_rate: churnRate,
      mrr,
      revenue,
      plays_today: playsToday,
      watch_hours_7: Math.round((watchSeconds7 / 3600) * 10) / 10,
    },
    series: {
      active: activeSeries,
      new_subs: seriesByDay(metrics, "new_subs", dayKeys),
      churned: seriesByDay(metrics, "churned", dayKeys),
    },
    revenue_by_market: revenueByMarket(metrics),
    top_titles: topTitles.map((row) => ({
      title_id: row.title_id,
      name: titleById.get(row.title_id)?.original_title ?? row.title_id,
      plays: row.plays,
      watch_hours: Math.round((num(row.watch_seconds) / 3600) * 10) / 10,
    })),
    alerts: {
      past_due: liveSubs.filter((view) => view.row.status === "past_due").length,
      grace: liveSubs.filter((view) => view.row.status === "grace").length,
      licences_expiring: expiringSoon,
      unlicensed_published: unlicensed,
      failed_events: failedEvents24h,
      data_requests_due: dueSoon,
    },
    live: liveRepo ? await liveDashboard(liveRepo, { nowMs }) : null,
  };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createAnalyticsRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    await requirePermission(createAuthzRepository(base44), user, "dashboard", "view");
    const body = await readBody(req);
    const data = await dashboardSummary(createRepository(base44), body, createLiveRepository(base44));
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});