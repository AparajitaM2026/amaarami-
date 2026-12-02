import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse } from "../../shared/accounts.ts";
import { createPermissionGuard } from "../../shared/authz.ts";
import {
  DAY_MS,
  addDays,
  createBillingRepository,
  nowIso,
  num,
  toMs,
  transition,
} from "../../shared/billing.ts";
import { chargeRenewal } from "../../shared/paymentSimulator.ts";

/**
 * subscription_dunning — hourly job: retries past-due charges, expires grace
 * periods, completes cancellations at the period end and retires old records.
 * A pending downgrade is applied by the next successful renewal.
 *
 * Contract: POST /api/v1/internal/jobs/subscription-dunning
 * Permission: system (scheduled job) / subscriptions.edit (manual run)
 */

// ===== LOGIC (portable) =====
export async function runDunning(repo, guard, user, { secret }) {
  if (user) await guard("subscriptions", "edit");
  const settings = await repo.billingSettings();
  const nowMs = Date.now();
  const now = nowIso();
  const subscriptions = await repo.listSubscriptions();
  const results = [];

  for (const row of subscriptions) {
    const fresh = await repo.getSubscription(row.id);
    if (!fresh) continue;
    const periodEnd = toMs(fresh.current_period_end);

    if (fresh.status === "past_due") {
      const retryAt = toMs(fresh.next_retry_at);
      if (Number.isFinite(retryAt) && retryAt > nowMs) continue;
      if (num(fresh.retry_count) > settings.retry_schedule_days.length) {
        const updated = await transition(
          repo,
          fresh,
          {
            status: "grace",
            next_retry_at: "",
            grace_end: addDays(now, settings.grace_days),
          },
          { event: "subscription.grace_started", source: "system", payload: { retries: num(fresh.retry_count) } },
        );
        results.push({ id: fresh.id, action: "grace", status: updated.status });
        continue;
      }
      const outcome = await chargeRenewal(repo, fresh, { secret });
      const after = await repo.getSubscription(fresh.id);
      results.push({ id: fresh.id, action: "retry", outcome: outcome.outcome, status: after?.status });
      continue;
    }

    if (fresh.status === "grace") {
      const graceEnd = toMs(fresh.grace_end);
      if (!Number.isFinite(graceEnd) || graceEnd > nowMs) continue;
      const updated = await transition(repo, fresh, { status: "expired" }, {
        event: "subscription.expired",
        source: "system",
        payload: { after: "grace" },
      });
      results.push({ id: fresh.id, action: "expired", status: updated.status });
      continue;
    }

    if (["active", "trialing"].includes(fresh.status)) {
      if (!fresh.cancel_at_period_end) continue;
      if (!Number.isFinite(periodEnd) || periodEnd > nowMs) continue;
      const updated = await transition(
        repo,
        fresh,
        { status: "cancelled", cancel_at_period_end: false },
        { event: "subscription.cancelled", source: "system", payload: { at: now } },
      );
      results.push({ id: fresh.id, action: "cancelled", status: updated.status });
      continue;
    }

    if (fresh.status === "cancelled") {
      if (!Number.isFinite(periodEnd) || periodEnd + 30 * DAY_MS > nowMs) continue;
      const updated = await transition(repo, fresh, { status: "expired" }, {
        event: "subscription.expired",
        source: "system",
        payload: { after: "cancelled" },
      });
      results.push({ id: fresh.id, action: "expired", status: updated.status });
    }
  }

  return { processed: results.length, results };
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
    const data = await runDunning(
      createRepository(base44),
      createPermissionGuard(base44, user),
      user,
      { secret },
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});