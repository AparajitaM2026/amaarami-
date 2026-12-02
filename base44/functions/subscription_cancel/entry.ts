import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  conflict,
  failureResponse,
  readBody,
} from "../../shared/accounts.ts";
import {
  ENTITLED_STATUSES,
  accountForUser,
  activeSubscription,
  createBillingRepository,
  loadMine,
  nowIso,
  subscriptionView,
  transition,
} from "../../shared/billing.ts";

/**
 * subscription_cancel — cancel at the end of the paid period. Access continues
 * until current_period_end; the dunning job turns it into cancelled/expired.
 *
 * Contract: POST /api/v1/me/subscription/cancel { reason }
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function cancelSubscription(repo, user, input) {
  const account = await accountForUser(repo, user);
  const { subscription, plan, price } = await activeSubscription(repo, account.id);
  if (!subscription || !ENTITLED_STATUSES.includes(subscription.status)) {
    throw conflict("There is no subscription to cancel.");
  }
  if (subscription.cancel_at_period_end) {
    return { subscription: subscriptionView(subscription, plan, price) };
  }
  const now = nowIso();
  await transition(
    repo,
    subscription,
    {
      cancel_at_period_end: true,
      cancelled_at: now,
      cancel_reason: String(input?.reason ?? "").slice(0, 400),
    },
    {
      event: "subscription.cancel_scheduled",
      source: "user",
      payload: { effective_at: subscription.current_period_end },
      actor: user,
      audit: "subscription.cancel_scheduled",
    },
  );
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
    const body = await readBody(req);
    const data = await cancelSubscription(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});