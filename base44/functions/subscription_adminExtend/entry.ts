import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody, validation } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import {
  addDays,
  createBillingRepository,
  nowIso,
  num,
  toMs,
  transition,
} from "../../shared/billing.ts";

/**
 * subscription_adminExtend — give an account extra days (a support gesture).
 * An expired or cancelled subscription starts again. Audited.
 *
 * Contract: POST /api/v1/admin/subscriptions/{id}/extend { days }
 * Permission: subscriptions.edit
 */

// ===== LOGIC (portable) =====
export async function adminExtendSubscription(repo, user, input) {
  const id = String(input?.subscription_id ?? "").trim();
  const subscription = id ? await repo.getSubscription(id) : null;
  if (!subscription) throw notFound("Subscription not found.");
  const days = Math.round(num(input?.days));
  if (!Number.isFinite(days) || days < 1 || days > 730) throw validation("Enter 1 to 730 days.");

  const now = nowIso();
  const base = Number.isFinite(toMs(subscription.current_period_end))
    ? subscription.current_period_end
    : now;
  const patch = {
    status: ["expired", "cancelled"].includes(subscription.status) ? "active" : subscription.status,
    current_period_end: addDays(base, days),
    cancel_at_period_end: false,
    cancelled_at: "",
    cancel_reason: "",
  };
  const updated = await transition(repo, subscription, patch, {
    event: "subscription.extended",
    source: "admin",
    payload: { days },
    actor: user,
    audit: "subscription.extended",
  });
  return { id: updated.id, status: updated.status, current_period_end: updated.current_period_end };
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
    const data = await adminExtendSubscription(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});