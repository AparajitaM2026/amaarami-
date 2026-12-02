/**
 * Viewing and revenue analytics — portable.
 *
 * Every number the dashboard, the reports and the Trending row show is derived
 * here from plain rows. No Base44 import: the Node.js API reuses this file with
 * its own repository.
 *
 * Conventions
 * - A day is a UTC day, `YYYY-MM-DD`.
 * - Money is integer minor units and is never added across currencies.
 * - MRR is the monthly equivalent of each active subscription's price.
 */
import { ENTITLED_STATUSES, PERIOD_MONTHS, num, toMs } from "./billing.ts";

export const REPORT_DAY_RANGES = Object.freeze([7, 30, 90]);
export const TRENDING_DAYS = 7;

/* --------------------------------- days ---------------------------------- */

export function dayKey(value) {
  const time = toMs(value);
  if (!Number.isFinite(time)) return "";
  return new Date(time).toISOString().slice(0, 10);
}

export function dayStart(key) {
  return `${key}T00:00:00.000Z`;
}

export function dayEnd(key) {
  const time = toMs(dayStart(key));
  return new Date(time + 24 * 60 * 60 * 1000).toISOString();
}

/** Every UTC day from `from` to `to`, inclusive. */
export function eachDay(from, to) {
  const start = toMs(dayStart(from));
  const end = toMs(dayStart(to));
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return [];
  const days = [];
  for (let time = start; time <= end; time += 24 * 60 * 60 * 1000) {
    days.push(dayKey(time));
  }
  return days;
}

/** The last `days` UTC days, ending today. */
export function rangeDays(days, now = new Date().toISOString()) {
  const count = Math.max(1, Math.round(num(days, 30)));
  const end = dayKey(now);
  const start = dayKey(toMs(dayStart(end)) - (count - 1) * 24 * 60 * 60 * 1000);
  return { from: start, to: end, days: eachDay(start, end) };
}

export function monthlyEquivalent(amountMinor, period) {
  const months = PERIOD_MONTHS[period] ?? 1;
  return Math.round(num(amountMinor) / months);
}

export function percent(part, total) {
  const whole = num(total);
  if (!whole) return 0;
  return Math.round((num(part) / whole) * 1000) / 10;
}

function within(iso, startMs, endMs) {
  const time = toMs(iso);
  return Number.isFinite(time) && time >= startMs && time < endMs;
}

export function entitledAt(subscription, endMs) {
  if (!ENTITLED_STATUSES.includes(subscription.status)) return false;
  const created = toMs(subscription.created_date);
  if (Number.isFinite(created) && created >= endMs) return false;
  if (subscription.status === "past_due" || subscription.status === "grace") return true;
  const periodEnd = toMs(subscription.current_period_end);
  const trialEnd = toMs(subscription.trial_end);
  if (Number.isFinite(periodEnd) && periodEnd >= endMs) return true;
  return Number.isFinite(trialEnd) && trialEnd >= endMs;
}

/** The moment a subscription stopped being entitled, if that happened. */
export function churnMoment(subscription) {
  if (!["cancelled", "expired"].includes(subscription.status)) return "";
  return subscription.cancelled_at || subscription.current_period_end || subscription.updated_date || "";
}

/* ------------------------------- snapshots -------------------------------- */

/**
 * One day of DailyMetricSnapshot rows per market, plan and currency.
 * includeSimulated = false keeps only records that are not simulated.
 */
export function snapshotMetrics({
  day,
  subscriptions = [],
  prices = [],
  plans = [],
  accounts = [],
  transactions = [],
  redemptions = [],
  includeSimulated = false,
}) {
  const startMs = toMs(dayStart(day));
  const endMs = toMs(dayEnd(day));
  const priceById = new Map((prices ?? []).map((row) => [row.id, row]));
  const planById = new Map((plans ?? []).map((row) => [row.id, row]));
  const accountById = new Map((accounts ?? []).map((row) => [row.id, row]));
  const discountByAccount = activeDiscountByAccount(redemptions);

  const buckets = new Map();
  const bucketFor = (market_code, plan_id, currency) => {
    const key = `${market_code}|${plan_id}|${currency}`;
    if (!buckets.has(key)) {
      buckets.set(key, {
        snapshot_date: day,
        market_code: market_code || "",
        plan_id: plan_id || "",
        currency: currency || "",
        active_subs: 0,
        trials: 0,
        new_subs: 0,
        churned: 0,
        mrr_minor: 0,
        revenue_minor: 0,
        includes_simulated: Boolean(includeSimulated),
      });
    }
    return buckets.get(key);
  };

  const keep = (row) => includeSimulated || row.is_simulated === false;

  for (const subscription of subscriptions) {
    if (!keep(subscription)) continue;
    const price = priceById.get(subscription.plan_price_id) ?? null;
    const account = accountById.get(subscription.account_id) ?? null;
    const market = price?.market_code || account?.market_code || "";
    const currency = price?.currency || account?.currency || "";
    const bucket = bucketFor(market, price?.plan_id ?? "", currency);
    if (entitledAt(subscription, endMs)) {
      bucket.active_subs += 1;
      if (subscription.status === "trialing") bucket.trials += 1;
      // MRR is paid revenue only: no trials, comps, suspended accounts or zero-price rows.
      const paid =
        subscription.status === "active" &&
        !["admin", "gift"].includes(String(subscription.source ?? "web")) &&
        !["suspended", "closed", "merged"].includes(String(account?.status ?? "active")) &&
        num(price?.amount_minor) > 0 &&
        (transactions ?? []).some(
          (row) =>
            row.subscription_id === subscription.id &&
            row.status === "succeeded" &&
            row.txn_type !== "refund",
        );
      if (paid) {
        const discount = discountByAccount.get(subscription.account_id) ?? 0;
        bucket.mrr_minor += Math.max(0, monthlyEquivalent(num(price?.amount_minor) - discount, price?.period));
      }
    }
    if (within(subscription.created_date, startMs, endMs)) bucket.new_subs += 1;
    if (within(churnMoment(subscription), startMs, endMs)) bucket.churned += 1;
  }

  for (const transaction of transactions) {
    if (!keep(transaction)) continue;
    const account = accountById.get(transaction.account_id) ?? null;
    const price = priceById.get(account?.plan_price_id) ?? null;
    const currency = transaction.currency || account?.currency || "";
    const market = account?.market_code || price?.market_code || "";
    const bucket = bucketFor(market, "", currency);
    const amount = num(transaction.amount_minor);
    if (!within(transaction.occurred_at || transaction.created_date, startMs, endMs)) continue;
    if (transaction.status !== "succeeded") continue;
    bucket.revenue_minor += transaction.txn_type === "refund" ? -amount : amount;
  }

  return [...buckets.values()].filter(
    (row) => row.market_code || row.plan_id || row.active_subs || row.revenue_minor,
  );
}

/**
 * Active discount per account: a redemption with no cycles left applies to
 * every following payment.
 */
export function activeDiscountByAccount(redemptions = []) {
  const map = new Map();
  for (const row of redemptions ?? []) {
    const discount = num(row.discount_minor);
    if (num(row.cycles_remaining) === 0 && discount > 0) map.set(row.account_id, discount);
  }
  return map;
}

/**
 * One day of TitleDailyStat rows per title, episode and market.
 * A progress row carries no account, so its market comes from the profile's
 * account (`profiles` = Profile rows).
 */
export function snapshotTitleStats({
  day,
  sessions = [],
  progress = [],
  accounts = [],
  profiles = [],
}) {
  const startMs = toMs(dayStart(day));
  const endMs = toMs(dayEnd(day));
  const accountById = new Map((accounts ?? []).map((row) => [row.id, row]));
  const accountByProfile = new Map((profiles ?? []).map((row) => [row.id, row.account_id]));
  const buckets = new Map();

  const bucketFor = (title_id, episode_id, market_code) => {
    const key = `${title_id}|${episode_id}|${market_code}`;
    if (!buckets.has(key)) {
      buckets.set(key, {
        stat_date: day,
        title_id,
        episode_id: episode_id || "",
        market_code: market_code || "",
        plays: 0,
        unique_profiles: 0,
        watch_seconds: 0,
        completions: 0,
      });
    }
    return buckets.get(key);
  };

  const profilesByBucket = new Map();
  for (const session of sessions) {
    if (!within(session.started_at, startMs, endMs)) continue;
    const account = accountById.get(session.account_id) ?? null;
    const bucket = bucketFor(session.title_id, session.episode_id, account?.market_code ?? "");
    bucket.plays += 1;
    const key = `${bucket.title_id}|${bucket.episode_id}|${bucket.market_code}`;
    if (!profilesByBucket.has(key)) profilesByBucket.set(key, new Set());
    if (session.profile_id) profilesByBucket.get(key).add(session.profile_id);
  }

  for (const row of progress) {
    if (!within(row.last_watched_at, startMs, endMs)) continue;
    const account = accountById.get(accountByProfile.get(row.profile_id)) ?? null;
    const bucket = bucketFor(row.title_id, row.episode_id, account?.market_code ?? "");
    const seconds = Math.min(num(row.position_sec), num(row.duration_sec) || num(row.position_sec));
    bucket.watch_seconds += Math.max(0, Math.round(seconds));
    if (row.is_completed) bucket.completions += 1;
  }

  for (const row of buckets.values()) {
    const key = `${row.title_id}|${row.episode_id}|${row.market_code}`;
    row.unique_profiles = profilesByBucket.get(key)?.size ?? 0;
  }

  return [...buckets.values()];
}

/* ------------------------------ aggregation ------------------------------- */

/** Totals per currency — two currencies are never added together. */
export function totalsByCurrency(rows, field) {
  const map = new Map();
  for (const row of rows ?? []) {
    const currency = String(row.currency ?? "").trim();
    if (!currency) continue;
    map.set(currency, (map.get(currency) ?? 0) + num(row[field]));
  }
  return [...map.entries()]
    .map(([currency, value]) => ({ currency, value }))
    .sort((left, right) => right.value - left.value);
}

/** One series point per day for a numeric field. */
export function seriesByDay(rows, field, days = []) {
  const byDay = new Map();
  for (const row of rows ?? []) {
    const key = String(row.snapshot_date ?? "");
    byDay.set(key, (byDay.get(key) ?? 0) + num(row[field]));
  }
  const keys = days.length ? days : [...byDay.keys()].sort();
  return keys.map((day) => ({ day, value: byDay.get(day) ?? 0 }));
}

/** Revenue split by market, keeping each currency apart. */
export function revenueByMarket(rows) {
  const map = new Map();
  for (const row of rows ?? []) {
    const key = `${row.market_code}|${row.currency}`;
    if (!map.has(key)) {
      map.set(key, { market_code: row.market_code ?? "", currency: row.currency ?? "", value: 0 });
    }
    map.get(key).value += num(row.revenue_minor);
  }
  return [...map.values()].sort((left, right) => right.value - left.value);
}

/** Totals per key, e.g. plan_id. */
export function sumBy(rows, key, field) {
  const map = new Map();
  for (const row of rows ?? []) {
    const id = String(row[key] ?? "");
    map.set(id, (map.get(id) ?? 0) + num(row[field]));
  }
  return map;
}

/** Title totals over a window, biggest first — the Trending and Top 10 order. */
export function titleTotals(titleStats, { limit = 20 } = {}) {
  const map = new Map();
  for (const row of titleStats ?? []) {
    if (!map.has(row.title_id)) {
      map.set(row.title_id, { title_id: row.title_id, plays: 0, unique_profiles: 0, watch_seconds: 0 });
    }
    const target = map.get(row.title_id);
    target.plays += num(row.plays);
    target.unique_profiles += num(row.unique_profiles);
    target.watch_seconds += num(row.watch_seconds);
  }
  return [...map.values()]
    .sort((left, right) => right.unique_profiles - left.unique_profiles || right.plays - left.plays)
    .slice(0, limit);
}

/** Title ids for the Trending row: most unique profiles over the last week. */
export function trendingTitleIds(titleStats, { limit = 20, now = new Date().toISOString() } = {}) {
  const { from } = rangeDays(TRENDING_DAYS, now);
  const window = (titleStats ?? []).filter((row) => String(row.stat_date ?? "") >= from);
  return titleTotals(window, { limit })
    .filter((row) => row.unique_profiles > 0 || row.plays > 0)
    .map((row) => row.title_id);
}

/** Title ids for Top 10 today: most plays yesterday. */
export function topTitleIds(titleStats, { limit = 10, now = new Date().toISOString() } = {}) {
  const yesterday = dayKey(toMs(dayStart(dayKey(now))) - 24 * 60 * 60 * 1000);
  const rows = (titleStats ?? []).filter((row) => String(row.stat_date ?? "") === yesterday);
  const map = new Map();
  for (const row of rows) {
    map.set(row.title_id, (map.get(row.title_id) ?? 0) + num(row.plays));
  }
  return [...map.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, limit)
    .map(([titleId]) => titleId);
}

/* -------------------------------- cohorts -------------------------------- */

/** Sign-up month × months retained. A month counts when the account had an
 *  entitled subscription covering any part of it. */
export function cohortTable({ accounts = [], subscriptions = [], months = 6, now = new Date().toISOString() }) {
  const todayKey = dayKey(now);
  const nowMs = toMs(dayStart(todayKey));
  const monthKeys = [];
  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const date = new Date(nowMs);
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() - offset);
    monthKeys.push(date.toISOString().slice(0, 7));
  }

  const subsByAccount = new Map();
  for (const row of subscriptions ?? []) {
    if (!subsByAccount.has(row.account_id)) subsByAccount.set(row.account_id, []);
    subsByAccount.get(row.account_id).push(row);
  }

  const rows = monthKeys.map((month) => ({ month, size: 0, cells: [] }));
  const rowByMonth = new Map(rows.map((row) => [row.month, row]));

  for (const account of accounts ?? []) {
    const month = String(account.created_date ?? "").slice(0, 7);
    const row = rowByMonth.get(month);
    if (!row) continue;
    row.size += 1;
    const subs = subsByAccount.get(account.id) ?? [];
    const baseIndex = monthKeys.indexOf(month);
    for (let index = baseIndex; index < monthKeys.length; index += 1) {
      const key = monthKeys[index];
      const startMs = toMs(dayStart(`${key}-01`));
      const endMs = toMs(dayStart(`${key}-01`)) + 31 * 24 * 60 * 60 * 1000;
      const retained = subs.some((subscription) => {
        const periodEnd = toMs(subscription.current_period_end);
        const trialEnd = toMs(subscription.trial_end);
        const start = toMs(subscription.created_date) || 0;
        const end = Math.max(periodEnd || 0, trialEnd || 0) || start;
        return start < endMs && end >= startMs && subscription.status !== "expired";
      });
      if (retained) {
        const cell = row.cells[index - baseIndex] ?? { offset: index - baseIndex, retained: 0 };
        cell.retained += 1;
        row.cells[index - baseIndex] = cell;
      }
    }
  }

  return rows.map((row) => ({
    month: row.month,
    size: row.size,
    cells: (row.cells.length ? row.cells : monthKeys.map((_, index) => ({ offset: index, retained: 0 })))
      .filter(Boolean)
      .map((cell) => ({
        offset: cell.offset,
        retained: cell.retained,
        pct: percent(cell.retained, row.size),
      })),
  }));
}

/** Share of subscriptions that started as trials and are no longer trialing. */
export function trialConversion(subscriptions = []) {
  const trials = (subscriptions ?? []).filter((row) => String(row.trial_end ?? "").trim());
  const converted = trials.filter((row) => row.status !== "trialing").length;
  return { trials: trials.length, converted, pct: percent(converted, trials.length) };
}

/** Cancellation reasons, most common first. */
export function churnReasons(subscriptions = []) {
  const map = new Map();
  for (const row of subscriptions ?? []) {
    if (!["cancelled", "expired"].includes(row.status)) continue;
    const reason = String(row.cancel_reason ?? "").trim() || "not_given";
    map.set(reason, (map.get(reason) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([reason, count]) => ({ reason, count }))
    .sort((left, right) => right.count - left.count);
}

// ===== REPOSITORY (Base44) =====
export function createAnalyticsRepository(base44) {
  const db = base44.asServiceRole.entities;
  return {
    listAccounts: () => db.Account.list("-created_date", 500),
    listUsers: () => db.User.list("-created_date", 500),
    listSubscriptions: () => db.Subscription.list("-created_date", 500),
    listPrices: () => db.PlanPrice.list("amount_minor", 500),
    listPlans: () => db.Plan.list("sort_order", 100),
    listMarkets: () => db.Market.list("sort_order", 100),
    listTransactions: () => db.Transaction.list("-occurred_at", 500),
    listRedemptions: () => db.CouponRedemption.list("-redeemed_at", 500),
    listRefunds: () => db.Refund.list("-created_date", 300),
    listCoupons: () => db.Coupon.list("code", 500),
    listMetrics: (from, to) =>
      db.DailyMetricSnapshot.filter(
        { snapshot_date: { $gte: from, $lte: to } },
        "snapshot_date",
        2000,
      ),
    createMetric: (data) => db.DailyMetricSnapshot.create(data),
    bulkCreateMetrics: (rows) => (rows.length ? db.DailyMetricSnapshot.bulkCreate(rows) : []),
    bulkCreateTitleStats: (rows) => (rows.length ? db.TitleDailyStat.bulkCreate(rows) : []),
    listTitleStats: (from, to) =>
      db.TitleDailyStat.filter({ stat_date: { $gte: from, $lte: to } }, "stat_date", 2000),
    createTitleStat: (data) => db.TitleDailyStat.create(data),
    listSessions: () => db.PlaybackSession.list("-started_at", 1000),
    listProgress: () => db.PlaybackProgress.list("-last_watched_at", 1000),
    listProfiles: () => db.Profile.list("-created_date", 1000),
    listTitles: () => db.Title.list("original_title", 300),
    listTitleGenres: () => db.TitleGenre.list("-created_date", 1000),
    listGenres: () => db.Genre.list("sort_order", 200),
    listLicenceWindows: () => db.LicenceWindow.list("-created_date", 500),
    listIntegrationEvents: () => db.IntegrationEvent.list("-created_date", 500),
    listDataRequests: () => db.DataRequest.list("-created_date", 300),
    listExportJobs: () => db.ExportJob.list("-created_date", 300),
    createExportJob: (data) => db.ExportJob.create(data),
    updateExportJob: (id, data) => db.ExportJob.update(id, data),
    listInvoices: () => db.Invoice.list("-created_date", 500),
    deleteMetricsForDay: (day) => db.DailyMetricSnapshot.deleteMany({ snapshot_date: day }),
    deleteTitleStatsForDay: (day) => db.TitleDailyStat.deleteMany({ stat_date: day }),
    createAudit: (entry) => db.AuditLog.create(entry),
  };
}

export default createAnalyticsRepository;