import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse } from "../../shared/accounts.ts";
import { createPermissionGuard } from "../../shared/authz.ts";
import {
  addDays,
  createBillingRepository,
  nowIso,
  num,
  toMs,
  transition,
} from "../../shared/billing.ts";
import { chargeRenewal } from "../../shared/paymentSimulator.ts";
import { formatAmount, notifyAccount } from "../../shared/notifications.ts";
/**
 * subscription_renewals — hourly job: trials and paid periods that have ended
 * are charged through the simulator, which then moves the subscription.
 *
 * Contract: POST /api/v1/internal/jobs/subscription-renewals
 * Permission: system (scheduled job) / subscriptions.edit (manual run)
 */

// ===== LOGIC (portable) =====
export async function runRenewals(repo, guard, user, { secret }) {
  if (user) await guard("subscriptions", "edit");
  const nowMs = Date.now();
  const subscriptions = await repo.listSubscriptions();
  const results = [];

  for (const row of subscriptions) {
    if (!["trialing", "active"].includes(row.status)) continue;
    const end = toMs(row.current_period_end);
    if (!Number.isFinite(end) || end > nowMs) continue;
    const fresh = await repo.getSubscription(row.id);
    if (!fresh || !["trialing", "active"].includes(fresh.status)) continue;

    if (fresh.cancel_at_period_end) {
      const updated = await transition(
        repo,
        fresh,
        { status: "cancelled", cancel_at_period_end: false },
        { event: "subscription.cancelled", source: "system", payload: { at: nowIso() } },
      );
      results.push({ id: fresh.id, action: "cancelled", status: updated.status });
      continue;
    }
    const outcome = await chargeRenewal(repo, fresh, { secret });
    const after = await repo.getSubscription(fresh.id);
    results.push({ id: fresh.id, action: "renewal", outcome: outcome.outcome, status: after?.status });
  }

  return { processed: results.length, results };
}

/**
 * Renewal, failure and cancellation messages. The period end doubles as the
 * reference, so a re-run of the hourly job never emails twice.
 */
async function notifyRenewals(base44, repo, results) {
  for (const row of results) {
    const subscription = await repo.getSubscription(row.id);
    if (!subscription) continue;
    const price = await repo.getPlanPrice(subscription.plan_price_id);
    const plan = price ? await repo.getPlan(price.plan_id) : null;
    const common = {
      plan_name: plan?.name ?? "",
      amount: formatAmount(price?.amount_minor, price?.currency),
      period_end: subscription.current_period_end,
      action_url: "/account/billing",
    };
    if (row.action === "cancelled") {
      await notifyAccount(base44, subscription.account_id, "subscription.cancelled", common, `${subscription.id}:cancelled:${subscription.current_period_end}`);
      continue;
    }
    if (row.outcome === "succeeded") {
      await notifyAccount(base44, subscription.account_id, "subscription.payment_succeeded", common, `${subscription.id}:${subscription.current_period_end}`);
    } else if (row.outcome === "failed") {
      await notifyAccount(base44, subscription.account_id, "subscription.payment_failed", common, `${subscription.id}:failed:${subscription.current_period_end}`);
    }
  }
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createBillingRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const secret = Deno.env.get("SIMULATOR_SIGNING_SECRET") ?? "";
    const repo = createRepository(base44);
    const data = await runRenewals(
      repo,
      createPermissionGuard(base44, user),
      user,
      { secret },
    );
    await notifyRenewals(base44, repo, data.results ?? []);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});