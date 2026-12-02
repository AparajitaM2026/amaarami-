import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { num, toMs } from "../../shared/billing.ts";
import {
  createAnalyticsRepository,
  percent,
  rangeDays,
  titleTotals,
  totalsByCurrency,
} from "../../shared/analytics.ts";

/**
 * reports_run — the four reports (subscriptions, revenue, content, coupons) from
 * one call. Each answers a table plus the series its chart draws.
 *
 * Contract: GET /api/v1/admin/reports?report=&days=&market_code=&include_simulated=
 * Permission: reports.view
 */

export const REPORTS = Object.freeze(["subscriptions", "revenue", "content", "coupons"]);

function inRange(iso, range) {
  const time = toMs(iso);
  if (!Number.isFinite(time)) return false;
  return time >= toMs(`${range.from}T00:00:00.000Z`) && time < toMs(`${range.to}T00:00:00.000Z`) + 86400000;
}

function countBy(rows, key) {
  const map = new Map();
  for (const row of rows) {
    const value = String(row[key] ?? "").trim() || "unknown";
    map.set(value, (map.get(value) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([value, count]) => ({ key: value, count }))
    .sort((left, right) => right.count - left.count);
}

// ===== LOGIC (portable) =====
export async function runReport(repo, input) {
  const report = String(input?.report ?? "subscriptions");
  if (!REPORTS.includes(report)) throw new Error("Unknown report.");
  const range = rangeDays(input?.days ?? 30);
  const includeSimulated = input?.include_simulated === true;
  const marketCode = String(input?.market_code ?? "").toUpperCase();

  const [subscriptions, prices, plans, transactions, refunds, accounts, users, coupons, redemptions] =
    await Promise.all([
      repo.listSubscriptions(),
      repo.listPrices(),
      repo.listPlans(),
      repo.listTransactions(),
      repo.listRefunds(),
      repo.listAccounts(),
      repo.listUsers(),
      repo.listCoupons(),
      repo.listRedemptions(),
    ]);

  const accountById = new Map(accounts.map((row) => [row.id, row]));
  const userById = new Map(users.map((row) => [row.id, row]));
  const priceById = new Map(prices.map((row) => [row.id, row]));
  const planById = new Map(plans.map((row) => [row.id, row]));
  const keep = (row) => includeSimulated || row.is_simulated === false;
  const marketOf = (row) => {
    const price = priceById.get(row.plan_price_id);
    return price?.market_code ?? accountById.get(row.account_id)?.market_code ?? "";
  };
  const emailOf = (accountId) => {
    const account = accountById.get(accountId);
    return account ? userById.get(account.owner_user_id)?.email ?? "" : "";
  };

  const subs = subscriptions
    .filter(keep)
    .filter((row) => !marketCode || marketOf(row) === marketCode);
  const subsInRange = subs.filter((row) => inRange(row.created_date, range));

  if (report === "subscriptions") {
    const byDay = new Map();
    for (const row of subsInRange) {
      const day = String(row.created_date ?? "").slice(0, 10);
      byDay.set(day, (byDay.get(day) ?? 0) + 1);
    }
    return {
      report,
      range,
      total: subsInRange.length,
      by_status: countBy(subs, "status"),
      by_plan: countBy(
        subs.map((row) => ({ plan_name: planById.get(priceById.get(row.plan_price_id)?.plan_id)?.name ?? "—" })),
        "plan_name",
      ),
      by_market: countBy(subs.map((row) => ({ market_code: marketOf(row) || "—" })), "market_code"),
      by_source: countBy(subs.map((row) => ({ source: row.source ?? "web" })), "source"),
      series: range.days.map((day) => ({ day, value: byDay.get(day) ?? 0 })),
    };
  }

  if (report === "revenue") {
    const charges = transactions
      .filter(keep)
      .filter((row) => row.status === "succeeded")
      .filter((row) => inRange(row.occurred_at || row.created_date, range))
      .filter((row) => !marketCode || accountById.get(row.account_id)?.market_code === marketCode);
    const chargeRows = charges.filter((row) => row.txn_type === "charge");
    const refundRows = charges.filter((row) => row.txn_type === "refund");
    const refundRecords = refunds
      .filter((row) => includeSimulated || row.is_simulated !== false)
      .filter((row) => inRange(row.created_date, range));

    const byMarket = new Map();
    const byPlan = new Map();
    const byPeriod = new Map();
    for (const row of chargeRows) {
      const account = accountById.get(row.account_id);
      const sub = subscriptions.find((entry) => entry.id === row.subscription_id);
      const price = sub ? priceById.get(sub.plan_price_id) : null;
      const market = account?.market_code ?? price?.market_code ?? "—";
      const marketKey = `${market}|${row.currency}`;
      byMarket.set(marketKey, (byMarket.get(marketKey) ?? 0) + num(row.amount_minor));
      const planName = price ? planById.get(price.plan_id)?.name ?? "—" : "—";
      byPlan.set(planName, (byPlan.get(planName) ?? 0) + num(row.amount_minor));
      const periodKey = `${price?.period ?? "one_off"}|${row.currency}`;
      byPeriod.set(periodKey, (byPeriod.get(periodKey) ?? 0) + num(row.amount_minor));
    }

    return {
      report,
      range,
      total: totalsByCurrency(chargeRows, "amount_minor"),
      by_market: [...byMarket.entries()].map(([key, value]) => {
        const [market_code, currency] = key.split("|");
        return { market_code, currency, value };
      }),
      by_plan: [...byPlan.entries()].map(([plan_name, value]) => ({ plan_name, value })),
      by_period: [...byPeriod.entries()].map(([key, value]) => {
        const [period, currency] = key.split("|");
        return { period, currency, value };
      }),
      refunds: {
        total: totalsByCurrency([...refundRows, ...refundRecords], "amount_minor"),
        count: refundRecords.length,
        rows: refundRecords.map((row) => ({
          id: row.id,
          amount_minor: num(row.amount_minor),
          status: row.status,
          transaction_id: row.transaction_id,
          created_date: row.created_date ?? "",
          account_email: emailOf(transactions.find((txn) => txn.id === row.transaction_id)?.account_id ?? ""),
        })),
      },
      series: range.days.map((day) => ({
        day,
        value: chargeRows
          .filter((row) => String(row.occurred_at || row.created_date).slice(0, 10) === day)
          .reduce((total, row) => total + num(row.amount_minor), 0),
      })),
    };
  }

  if (report === "content") {
    const [stats, titles, titleGenres, genres] = await Promise.all([
      repo.listTitleStats(range.from, range.to),
      repo.listTitles(),
      repo.listTitleGenres(),
      repo.listGenres(),
    ]);
    const titleById = new Map(titles.map((row) => [row.id, row]));
    const genreById = new Map(genres.map((row) => [row.id, row]));
    const genreTitleIds = new Map();
    for (const link of titleGenres) {
      if (!genreTitleIds.has(link.genre_id)) genreTitleIds.set(link.genre_id, new Set());
      genreTitleIds.get(link.genre_id).add(link.title_id);
    }

    const totals = titleTotals(stats, { limit: 10 });
    const plays = stats.reduce((total, row) => total + num(row.plays), 0);
    const completions = stats.reduce((total, row) => total + num(row.completions), 0);

    const byGenre = [];
    for (const [genreId, ids] of genreTitleIds) {
      const seconds = stats
        .filter((row) => ids.has(row.title_id))
        .reduce((total, row) => total + num(row.watch_seconds), 0);
      if (seconds <= 0) continue;
      byGenre.push({
        genre: genreById.get(genreId)?.name ?? genreId,
        watch_hours: Math.round((seconds / 3600) * 10) / 10,
      });
    }

    return {
      report,
      range,
      top_titles: totals.map((row) => ({
        title_id: row.title_id,
        name: titleById.get(row.title_id)?.original_title ?? row.title_id,
        plays: row.plays,
        unique_profiles: row.unique_profiles,
        watch_hours: Math.round((num(row.watch_seconds) / 3600) * 10) / 10,
      })),
      completion_rate: percent(completions, plays),
      plays,
      completions,
      watch_hours_by_genre: byGenre.sort((left, right) => right.watch_hours - left.watch_hours).slice(0, 12),
    };
  }

  // coupons
  const couponById = new Map(coupons.map((row) => [row.id, row]));
  const inRangeRedemptions = redemptions.filter((row) => inRange(row.redeemed_at || row.created_date, range));
  const grouped = new Map();
  for (const row of inRangeRedemptions) {
    const coupon = couponById.get(row.coupon_id);
    const key = row.coupon_id;
    if (!grouped.has(key)) {
      grouped.set(key, {
        coupon_id: key,
        code: coupon?.code ?? key,
        coupon_type: coupon?.coupon_type ?? "",
        redemptions: 0,
        by_currency: new Map(),
      });
    }
    const entry = grouped.get(key);
    entry.redemptions += 1;
    const currency = row.currency ?? "—";
    entry.by_currency.set(currency, (entry.by_currency.get(currency) ?? 0) + num(row.discount_minor));
  }

  return {
    report,
    range,
    total_redemptions: inRangeRedemptions.length,
    rows: [...grouped.values()]
      .map((entry) => ({
        coupon_id: entry.coupon_id,
        code: entry.code,
        coupon_type: entry.coupon_type,
        redemptions: entry.redemptions,
        discount: [...entry.by_currency.entries()].map(([currency, value]) => ({ currency, value })),
      }))
      .sort((left, right) => right.redemptions - left.redemptions),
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
    await requirePermission(createAuthzRepository(base44), user, "reports", "view");
    const body = await readBody(req);
    const data = await runReport(createRepository(base44), body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});