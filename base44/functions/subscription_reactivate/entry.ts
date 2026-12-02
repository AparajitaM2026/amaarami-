import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authenticate, conflict, failureResponse } from "../../shared/accounts.ts";
import {
  ENTITLED_STATUSES,
  accountForUser,
  activeSubscription,
  createBillingRepository,
  loadMine,
  transition,
} from "../../shared/billing.ts";

/**
 * subscription_reactivate — undo a pending cancellation before the period ends.
 *
 * Contract: POST /api/v1/me/subscription/reactivate
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function reactivateSubscription(repo, user) {
  const account = await accountForUser(repo, user);
  const { subscription } = await activeSubscription(repo, account.id);
  if (!subscription || !ENTITLED_STATUSES.includes(subscription.status)) {
    throw conflict("There is no subscription to reactivate.");
  }
  if (subscription.cancel_at_period_end) {
    await transition(
      repo,
      subscription,
      { cancel_at_period_end: false, cancelled_at: "", cancel_reason: "" },
      {
        event: "subscription.reactivated",
        source: "user",
        payload: { effective_at: subscription.current_period_end },
        actor: user,
        audit: "subscription.reactivated",
      },
    );
  }
  const mine = await loadMine(repo, user);
  return { subscription: mine.subscription, entitlement: mine.entitlement };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createBillingRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await authenticate(base44);
    const data = await reactivateSubscription(createRepository(base44), user);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});