import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { churnReasons, cohortTable, createAnalyticsRepository, trialConversion } from "../../shared/analytics.ts";

/**
 * analytics_cohorts — sign-up cohort retention, trial-to-paid conversion and the
 * cancellation reasons from the survey.
 *
 * Contract: GET /api/v1/admin/analytics/cohorts?months=
 * Permission: analytics.view
 */

// ===== LOGIC (portable) =====
export async function analyticsCohorts(repo, input) {
  const months = Math.max(3, Math.min(12, Number(input?.months ?? 6) || 6));
  const [accounts, subscriptions] = await Promise.all([
    repo.listAccounts(),
    repo.listSubscriptions(),
  ]);

  return {
    months,
    cohorts: cohortTable({ accounts, subscriptions, months }),
    trial_conversion: trialConversion(subscriptions),
    churn_reasons: churnReasons(subscriptions),
    totals: {
      accounts: accounts.length,
      subscriptions: subscriptions.length,
    },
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
    await requirePermission(createAuthzRepository(base44), user, "analytics", "view");
    const body = await readBody(req);
    const data = await analyticsCohorts(createRepository(base44), body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});