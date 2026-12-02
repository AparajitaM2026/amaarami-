import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import {
  createBillingRepository,
  nowIso,
  transition,
} from "../../shared/billing.ts";

/**
 * subscription_adminCancel — stop a subscription now, or at the end of the
 * period it has already paid for. Audited.
 *
 * Contract: POST /api/v1/admin/subscriptions/{id}/cancel
 * Permission: subscriptions.edit
 */

// ===== LOGIC (portable) =====
export async function adminCancelSubscription(repo, user, input) {
  const id = String(input?.subscription_id ?? "").trim();
  const subscription = id ? await repo.getSubscription(id) : null;
  if (!subscription) throw notFound("Subscription not found.");
  const now = nowIso();
  const immediately = input?.immediately === true;
  const patch = {
    cancelled_at: now,
    cancel_reason: String(input?.reason ?? "").slice(0, 400),
    ...(immediately ? { status: "cancelled", cancel_at_period_end: false } : { cancel_at_period_end: true }),
  };
  const updated = await transition(repo, subscription, patch, {
    event: immediately ? "subscription.admin_cancelled" : "subscription.cancel_scheduled",
    source: "admin",
    payload: { immediately },
    actor: user,
    audit: immediately ? "subscription.admin_cancelled" : "subscription.cancel_scheduled",
  });
  return { id: updated.id, status: updated.status, cancel_at_period_end: Boolean(updated.cancel_at_period_end) };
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
    const data = await adminCancelSubscription(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});