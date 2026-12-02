import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody, validation } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import {
  createBillingRepository,
  nowIso,
  transition,
} from "../../shared/billing.ts";
import { chargeRenewal } from "../../shared/paymentSimulator.ts";

/**
 * subscription_devAction — the two development-only lifecycle buttons on the
 * subscription detail page. "jump_to_period_end" moves the period end to now;
 * "run_renewal" charges the plan through the simulator straight away.
 *
 * Contract: POST /api/v1/admin/subscriptions/{id}/dev-action { action }
 * Permission: subscriptions.edit
 */

// ===== LOGIC (portable) =====
export async function devAction(repo, user, input, { secret }) {
  const id = String(input?.subscription_id ?? "").trim();
  const action = String(input?.action ?? "").trim();
  if (!["run_renewal", "jump_to_period_end"].includes(action)) {
    throw validation("Choose a development action.");
  }
  const subscription = id ? await repo.getSubscription(id) : null;
  if (!subscription) throw notFound("Subscription not found.");

  if (action === "jump_to_period_end") {
    const now = nowIso();
    const patch = { current_period_end: now };
    if (subscription.status === "trialing") patch.trial_end = now;
    const updated = await transition(repo, subscription, patch, {
      event: "subscription.period_ended_early",
      source: "simulator",
      payload: { action },
      actor: user,
      audit: "subscription.dev_jump_to_period_end",
    });
    return { id: updated.id, action, current_period_end: updated.current_period_end };
  }

  const result = await chargeRenewal(repo, subscription, { secret });
  await repo.createAudit({
    actor_user_id: user?.id ?? "system",
    actor_role: user?.role ?? "system",
    action: "subscription.dev_run_renewal",
    entity_type: "Subscription",
    entity_id: subscription.id,
    before: { status: subscription.status },
    after: { outcome: result.outcome },
    ip: "",
    occurred_at: nowIso(),
  });
  const fresh = await repo.getSubscription(subscription.id);
  return {
    id: subscription.id,
    action,
    outcome: result.outcome,
    status: fresh?.status ?? subscription.status,
    transaction_id: result.transaction_id,
  };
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
    await requirePermission(createAuthzRepository(base44), user, "subscriptions", "edit");
    const body = await readBody(req);
    const secret = Deno.env.get("SIMULATOR_SIGNING_SECRET") ?? "";
    const data = await devAction(createRepository(base44), user, body, { secret });
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});