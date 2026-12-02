import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody, validation } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import {
  accountForUser,
  addDays,
  createBillingRepository,
  nowIso,
  num,
  recordEvent,
} from "../../shared/billing.ts";

/**
 * subscription_grantComplimentary — give an account a plan with no charge, for
 * a chosen number of days. Staff use it to give themselves access for testing.
 *
 * Contract: POST /api/v1/admin/subscriptions/grant { email, plan_id, days }
 * Permission: subscriptions.edit
 */

// ===== LOGIC (portable) =====
export async function grantComplimentary(repo, user, input) {
  const email = String(input?.email ?? "").trim().toLowerCase();
  const planId = String(input?.plan_id ?? "").trim();
  const days = Math.round(num(input?.days, 30));
  if (!email) throw validation("Enter the account email.");
  if (!planId) throw validation("Choose a plan.");
  if (days < 1 || days > 730) throw validation("Enter 1 to 730 days.");

  const plan = await repo.getPlan(planId);
  if (!plan) throw notFound("That plan no longer exists.");
  const users = await repo.listUsers();
  const owner = users.find((row) => String(row.email ?? "").toLowerCase() === email);
  if (!owner) throw notFound("No user uses that email.");
  const account = owner.account_id
    ? await repo.getAccount(owner.account_id)
    : await repo.findAccountByOwner(owner.id);
  if (!account) throw notFound("That user has no account yet.");

  const prices = (await repo.listPrices()).filter(
    (row) => row.plan_id === plan.id && row.is_active !== false,
  );
  if (!prices.length) throw notFound("That plan has no active price.");
  const price =
    prices.find(
      (row) =>
        String(row.market_code).toUpperCase() === String(account.market_code ?? "").toUpperCase() &&
        row.period === "monthly",
    ) ??
    prices.find((row) => String(row.market_code).toUpperCase() === "GLOBAL") ??
    prices[0];

  const now = nowIso();
  const existing = (await repo.listSubscriptionsByAccount(account.id))[0] ?? null;
  const data = {
    plan_price_id: price.id,
    status: "active",
    current_period_start: now,
    current_period_end: addDays(now, days),
    trial_end: "",
    grace_end: "",
    cancel_at_period_end: false,
    cancelled_at: "",
    cancel_reason: "",
    pending_plan_price_id: "",
    source: "admin",
    retry_count: 0,
    next_retry_at: "",
  };
  const subscription = existing
    ? await repo.updateSubscription(existing.id, data)
    : await repo.createSubscription({
        account_id: account.id,
        provider: "payment_simulator",
        provider_subscription_id: "",
        is_simulated: true,
        ...data,
      });

  await recordEvent(repo, subscription, {
    type: "subscription.granted",
    from: existing?.status ?? "",
    to: "active",
    source: "admin",
    payload: { plan_id: plan.id, days, granted_by: user?.id ?? "" },
  });

  return {
    subscription_id: subscription.id,
    account_id: account.id,
    email: owner.email,
    plan_name: plan.name,
    status: subscription.status,
    current_period_end: subscription.current_period_end,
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
    const data = await grantComplimentary(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});