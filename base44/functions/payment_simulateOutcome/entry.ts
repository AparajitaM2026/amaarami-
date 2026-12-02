import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  conflict,
  failureResponse,
  notFound,
  readBody,
  serverError,
  validation,
} from "../../shared/accounts.ts";
import {
  ENTITLED_STATUSES,
  PAYMENT_PROVIDER,
  TRIAL_CHECKOUT_ID,
  accountForUser,
  addDays,
  createBillingRepository,
  nowIso,
  num,
  recordEvent,
  saveCheckoutMethod,
  startPatch,
  trialRefused,
} from "../../shared/billing.ts";
import { cyclesAfterFirst, discountForPrice, normalizeCode, validateCoupon } from "../../shared/coupons.ts";
import { emitPaymentEvent, paymentEventInput } from "../../shared/paymentSimulator.ts";
import { formatAmount, notifyAccount } from "../../shared/notifications.ts";

/**
 * payment_simulateOutcome — the three buttons on the simulated payment page.
 * A paid checkout emits a SIGNED payment event through the P03 pipeline; a free
 * trial (or a free-period coupon) moves no money, so it creates no charge at all
 * and is recorded as a SubscriptionEvent with the payment method saved.
 *
 * A promo code is validated again here, right before the charge, and the
 * redemption is written by the payment handler once money settled.
 *
 * Contract: POST /api/v1/dev/payments/simulate { checkout_id, plan_price_id, outcome, method_type, coupon_code }
 * Permission: signed_in (the checkout must belong to the caller)
 */

export const OUTCOMES = Object.freeze(["succeed", "fail", "pending"]);

/** The simulated instrument's display fields. No card data is ever received. */
function methodFields(methodType) {
  return {
    method_type: methodType,
    brand:
      methodType === "card"
        ? "Visa"
        : methodType === "upi"
          ? "UPI"
          : methodType === "wallet"
            ? "Wallet"
            : "Mobile money",
    last4: methodType === "card" ? "4242" : "",
    expiry_month: methodType === "card" ? 12 : 0,
    expiry_year: methodType === "card" ? new Date().getUTCFullYear() + 3 : 0,
  };
}

/** Re-validates the code against the price and the account's own history. */
async function revalidateCoupon(repo, { code, account, price, plan }) {
  const wanted = normalizeCode(code);
  if (!wanted) return null;
  const [coupons, campaigns, redemptions, transactions] = await Promise.all([
    repo.listCoupons(),
    repo.listCampaigns(),
    repo.listRedemptions(),
    repo.listTransactionsByAccount(account.id),
  ]);
  const hadPaid = transactions.some(
    (row) => row.txn_type === "charge" && row.status === "succeeded" && num(row.amount_minor) > 0,
  );
  const result = validateCoupon({
    code: wanted,
    coupons,
    campaigns,
    redemptions,
    account,
    price,
    plan,
    hadPaid,
    now: nowIso(),
  });
  if (!result.valid) throw conflict(result.reason, { reason_code: result.reason_code });
  return result;
}

/** The redemption payload the payment handler writes once money settled. */
function couponPayload(result, discountMinor, price) {
  if (!result?.valid) return null;
  return {
    coupon_id: result.coupon.id,
    code: result.coupon.code,
    discount_minor: discountMinor,
    currency: price.currency,
    cycles_remaining: num(result.coupon.duration_cycles) === 0 ? -1 : cyclesAfterFirst(result.coupon),
  };
}

/**
 * A trial start: no transaction, the method is saved and trial.started is the
 * record. A refused or abandoned step leaves the account untouched.
 */
async function startTrial({ repo, account, price, outcome, methodType, trialDays, coupon }) {
  if (!(trialDays > 0)) throw validation("This plan has no free trial.");
  const existing = await repo.listSubscriptionsByAccount(account.id);
  if (existing.some((row) => ENTITLED_STATUSES.includes(row.status))) {
    throw conflict("You already have a subscription.");
  }
  if (outcome !== "succeed") {
    return {
      outcome,
      checkout_id: TRIAL_CHECKOUT_ID,
      plan_price_id: price.id,
      processing_status: "not_charged",
    };
  }

  const now = nowIso();
  const start = startPatch({ price, now, trialAllowed: true });
  const trialEnd = addDays(now, trialDays);
  const subscription = await repo.createSubscription({
    account_id: account.id,
    plan_price_id: price.id,
    status: "trialing",
    current_period_start: start.current_period_start,
    current_period_end: trialEnd,
    trial_end: trialEnd,
    grace_end: "",
    cancel_at_period_end: false,
    cancelled_at: "",
    cancel_reason: "",
    pending_plan_price_id: "",
    source: "web",
    provider: PAYMENT_PROVIDER,
    provider_subscription_id: `trial_${account.id}`,
    retry_count: 0,
    next_retry_at: "",
    is_simulated: true,
  });
  await saveCheckoutMethod(repo, account.id, methodFields(methodType), subscription.id);
  if (coupon?.valid) {
    await repo.createRedemption({
      coupon_id: coupon.coupon.id,
      account_id: account.id,
      subscription_id: subscription.id,
      discount_minor: 0,
      currency: price.currency,
      cycles_remaining: 0,
      redeemed_at: now,
    });
  }
  await recordEvent(repo, subscription, {
    type: "trial.started",
    from: "",
    to: "trialing",
    source: "web",
    payload: {
      plan_price_id: price.id,
      method_type: methodType,
      trial_days: trialDays,
      ...(coupon?.valid ? { coupon_code: String(coupon.coupon.code) } : {}),
    },
  });

  return {
    outcome,
    checkout_id: TRIAL_CHECKOUT_ID,
    subscription_id: subscription.id,
    plan_price_id: price.id,
    processing_status: "processed",
  };
}

// ===== LOGIC (portable) =====
export async function simulateOutcome(repo, user, input, { secret }) {
  const checkoutId = String(input?.checkout_id ?? "").trim();
  const priceId = String(input?.plan_price_id ?? "").trim();
  const outcome = String(input?.outcome ?? "").trim();
  if (!checkoutId || !priceId) throw validation("The checkout is incomplete.");
  if (!OUTCOMES.includes(outcome)) throw validation("Choose an outcome.");

  const account = await accountForUser(repo, user);
  // The client may only name a price that is on sale.
  const price = await repo.getPlanPrice(priceId);
  if (!price || price.is_active === false) throw notFound("That plan is no longer available.");
  const plan = await repo.getPlan(price.plan_id);

  const methodType = String(input?.method_type ?? "card");
  const method = ["card", "upi", "wallet", "bank_transfer", "mobile_money"].includes(methodType)
    ? methodType
    : "card";

  const coupon = await revalidateCoupon(repo, {
    code: input?.coupon_code,
    account,
    price,
    plan,
  });

  if (checkoutId === TRIAL_CHECKOUT_ID) {
    const settings = await repo.billingSettings();
    const refused = await trialRefused(repo, account.id, settings);
    const trialDays = Math.max(
      num(price.trial_days) > 0 && !refused ? num(price.trial_days) : 0,
      coupon?.valid ? coupon.free_days : 0,
    );
    return startTrial({ repo, account, price, outcome, methodType: method, trialDays, coupon });
  }

  const transaction = await repo.getTransaction(checkoutId);
  if (!transaction || transaction.account_id !== account.id) throw notFound("Checkout not found.");
  if (transaction.status !== "pending") {
    throw conflict("This checkout has already been completed.", { status: transaction.status });
  }

  const original = num(price.amount_minor);
  const discount = coupon?.valid ? Math.min(discountForPrice(coupon.coupon, original), original) : 0;
  const expected = Math.max(0, original - discount);
  if (
    String(price.currency) !== String(transaction.currency) ||
    num(transaction.amount_minor) !== expected
  ) {
    throw validation("The checkout does not match that price.");
  }

  const eventType =
    outcome === "succeed" ? "payment.succeeded" : outcome === "fail" ? "payment.failed" : "payment.pending";

  const event = paymentEventInput({
    type: eventType,
    external_id: `${transaction.id}_${outcome}`,
    payload: {
      purpose: "checkout",
      transaction_id: transaction.id,
      account_id: account.id,
      plan_price_id: price.id,
      trial: false,
      source: "web",
      ...methodFields(method),
      provider_txn_id: `sim_${transaction.id}_${outcome}`,
      failure_reason: "The simulated payment was declined.",
      ...(coupon?.valid ? { coupon: couponPayload(coupon, discount, price) } : {}),
    },
  });

  const result = await emitPaymentEvent(repo, event, secret);
  if (!result.record) throw serverError("The payment event could not be stored.");
  if (result.record.processing_status === "failed") {
    throw serverError(result.record.error_message || "The payment could not be processed.");
  }
  return {
    outcome,
    checkout_id: transaction.id,
    processing_status: result.duplicate ? "ignored_duplicate" : result.record.processing_status,
    plan_price_id: price.id,
  };
}

/**
 * The automatic messages a finished checkout sends: trial started, payment
 * succeeded, payment failed. References keep every message unique.
 */
async function notifyCheckout(base44, repo, user, body, data) {
  const account = await accountForUser(repo, user);
  const price = data?.plan_price_id ? await repo.getPlanPrice(data.plan_price_id) : null;
  const plan = price ? await repo.getPlan(price.plan_id) : null;
  const subscription = data?.subscription_id ? await repo.getSubscription(data.subscription_id) : null;
  const common = {
    plan_name: plan?.name ?? "",
    amount: formatAmount(price?.amount_minor, price?.currency),
    period_end: subscription?.current_period_end ?? "",
    action_url: "/account/billing",
  };
  const outcome = String(body?.outcome ?? "");
  if (data?.checkout_id === TRIAL_CHECKOUT_ID) {
    await notifyAccount(base44, account.id, "subscription.trial_started", common, data.subscription_id);
    return;
  }
  if (outcome === "succeed") {
    await notifyAccount(base44, account.id, "subscription.payment_succeeded", common, data.checkout_id);
  } else if (outcome === "fail") {
    await notifyAccount(base44, account.id, "subscription.payment_failed", common, `${data.checkout_id}:failed`);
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
    const user = await authenticate(base44);
    const body = await readBody(req);
    const secret = Deno.env.get("SIMULATOR_SIGNING_SECRET") ?? "";
    const repo = createRepository(base44);
    const data = await simulateOutcome(repo, user, body, { secret });
    await notifyCheckout(base44, repo, user, body, data);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});