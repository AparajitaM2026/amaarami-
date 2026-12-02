import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  conflict,
  failureResponse,
  notFound,
  readBody,
} from "../../shared/accounts.ts";
import {
  ENTITLED_STATUSES,
  PAYMENT_PROVIDER,
  accountForUser,
  activeSubscription,
  createBillingRepository,
  isUpgrade,
  loadMine,
  nowIso,
  num,
  prorationPreview,
  subscriptionView,
  transition,
} from "../../shared/billing.ts";
import { createPaymentProvider, emitPaymentEvent, paymentEventInput } from "../../shared/paymentSimulator.ts";

/**
 * subscription_changePlan — an upgrade is immediate and charges the prorated
 * difference; a downgrade is stored and applied at the next renewal. Called
 * once without confirm for the preview, then with confirm to act.
 *
 * Contract: POST /api/v1/me/subscription/plan { plan_price_id, confirm }
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function changePlan(repo, user, input, { secret }) {
  const account = await accountForUser(repo, user);
  const { subscription, price: currentPrice, plan: currentPlan } = await activeSubscription(
    repo,
    account.id,
  );
  if (!subscription || !ENTITLED_STATUSES.includes(subscription.status)) {
    throw conflict("Choose a plan first.");
  }
  const newPrice = await repo.getPlanPrice(String(input?.plan_price_id ?? ""));
  if (!newPrice || newPrice.is_active === false) throw notFound("That plan is no longer available.");
  const newPlan = await repo.getPlan(newPrice.plan_id);
  if (newPrice.id === subscription.plan_price_id) {
    throw conflict("That is already your plan.");
  }

  const now = nowIso();
  const confirm = input?.confirm === true;

  if (!isUpgrade(currentPlan, newPlan)) {
    if (!confirm) {
      return {
        mode: "downgrade",
        preview: {
          amount_minor: 0,
          currency: newPrice.currency,
          effective_at: subscription.current_period_end,
        },
        subscription: subscriptionView(subscription, currentPlan, currentPrice),
      };
    }
    await transition(
      repo,
      subscription,
      { pending_plan_price_id: newPrice.id },
      {
        event: "plan.change_scheduled",
        source: "user",
        payload: { plan_price_id: newPrice.id, effective_at: subscription.current_period_end },
        actor: user,
        audit: "subscription.plan_scheduled",
      },
    );
    return {
      mode: "downgrade",
      scheduled: true,
      preview: { amount_minor: 0, currency: newPrice.currency, effective_at: subscription.current_period_end },
    };
  }

  const preview = prorationPreview({ subscription, currentPrice, newPrice, now });
  if (!confirm) {
    return {
      mode: "upgrade",
      preview,
      subscription: subscriptionView(subscription, currentPlan, currentPrice),
    };
  }
  const method = await repo.findPaymentMethod(account.id);
  if (!method) throw conflict("Add a payment method first.", { reason: "payment_method_required" });

  const transaction = await repo.createTransaction({
    account_id: account.id,
    subscription_id: subscription.id,
    billing_entity_id: newPrice.billing_entity_id || account.billing_entity_id || "",
    txn_type: "charge",
    amount_minor: preview.amount_minor,
    tax_minor: 0,
    currency: newPrice.currency,
    status: "pending",
    provider: PAYMENT_PROVIDER,
    provider_txn_id: "",
    failure_reason: "",
    occurred_at: now,
    is_simulated: true,
  });
  const provider = createPaymentProvider();
  const charge = provider.chargeSavedMethod({
    amount_minor: preview.amount_minor,
    currency: newPrice.currency,
  });
  const event = paymentEventInput({
    type: charge.outcome === "failed" ? "payment.failed" : "payment.succeeded",
    external_id: `proration_${transaction.id}`,
    payload: {
      purpose: "proration",
      transaction_id: transaction.id,
      subscription_id: subscription.id,
      plan_price_id: newPrice.id,
      provider_txn_id: charge.provider_txn_id,
      failure_reason: "The upgrade charge was declined.",
    },
  });
  const result = await emitPaymentEvent(repo, event, secret);
  if (result.record?.processing_status === "failed") {
    throw conflict(result.record.error_message || "The upgrade could not be charged.");
  }
  const mine = await loadMine(repo, user);
  return {
    mode: "upgrade",
    preview,
    charged: charge.outcome === "succeeded",
    subscription: mine.subscription,
    entitlement: mine.entitlement,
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
    const user = await authenticate(base44);
    const body = await readBody(req);
    const secret = Deno.env.get("SIMULATOR_SIGNING_SECRET") ?? "";
    const data = await changePlan(createRepository(base44), user, body, { secret });
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});