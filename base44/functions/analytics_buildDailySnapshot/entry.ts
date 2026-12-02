import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { auditRow, nowIso, num } from "../../shared/billing.ts";
import {
  createAnalyticsRepository,
  rangeDays,
  snapshotMetrics,
  snapshotTitleStats,
} from "../../shared/analytics.ts";

/**
 * analytics_buildDailySnapshot — the nightly job (00:30 UTC) and the development
 * "Rebuild snapshots" button. Writes DailyMetricSnapshot per market, plan and
 * currency, and TitleDailyStat per title, episode and market.
 *
 * Both variants are stored: includes_simulated = false (real only) and true, so
 * the dashboard toggle only picks rows.
 *
 * Contract: POST /api/v1/admin/analytics/snapshots { date?, days? }
 * Permission: analytics.edit (a scheduled call carries no user and runs as the job)
 */

// ===== LOGIC (portable) =====
export async function buildSnapshots(repo, input, { user = null } = {}) {
  const requested = String(input?.date ?? "").slice(0, 10);
  const dayCount = Math.max(1, Math.min(90, Number(input?.days ?? 1) || 1));
  const days = requested ? [requested] : rangeDays(dayCount).days;

  const [
    subscriptions,
    prices,
    plans,
    accounts,
    transactions,
    redemptions,
    sessions,
    progress,
    profiles,
  ] = await Promise.all([
    repo.listSubscriptions(),
    repo.listPrices(),
    repo.listPlans(),
    repo.listAccounts(),
    repo.listTransactions(),
    repo.listRedemptions(),
    repo.listSessions(),
    repo.listProgress(),
    repo.listProfiles(),
  ]);

  const written = [];
  for (const day of days) {
    await repo.deleteMetricsForDay(day);
    await repo.deleteTitleStatsForDay(day);

    const base = { day, subscriptions, prices, plans, accounts, transactions, redemptions };
    const metrics = [
      ...snapshotMetrics({ ...base, includeSimulated: false }),
      ...snapshotMetrics({ ...base, includeSimulated: true }),
    ];
    if (metrics.length) await repo.bulkCreateMetrics(metrics);

    const stats = snapshotTitleStats({ day, sessions, progress, accounts, profiles });
    if (stats.length) await repo.bulkCreateTitleStats(stats);

    written.push({ day, metric_rows: metrics.length, title_rows: stats.length });
  }

  if (user) {
    await repo.createAudit(
      auditRow(user, {
        action: "analytics.snapshots_rebuilt",
        entity_type: "DailyMetricSnapshot",
        entity_id: days[days.length - 1] ?? "",
        before: null,
        after: { days: written, rebuilt_at: nowIso() },
      }),
    );
  }

  const snapshotRows = written.reduce(
    (total, row) => total + num(row.metric_rows) + num(row.title_rows),
    0,
  );
  return { days_written: written.length, snapshot_rows: snapshotRows, days: written };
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
    if (user?.id) {
      await requirePermission(createAuthzRepository(base44), user, "analytics", "edit");
    }
    const body = await readBody(req);
    const data = await buildSnapshots(createRepository(base44), body, { user });
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});