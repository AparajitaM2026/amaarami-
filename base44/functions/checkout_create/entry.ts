import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  conflict,
  failureResponse,
  notFound,
  readBody,
  validation,
} from "../../shared/accounts.ts";
import {
  ENTITLED_STATUSES,
  PAYMENT_PROVIDER,
  TRIAL_CHECKOUT_ID,
  accountForUser,
  createBillingRepository,
  nowIso,
  num,
  pickTaxRule,
  taxFromInclusive,
  trialRefused,
} from "../../shared/billing.ts";
import { normalizeCode, validateCoupon } from "../../shared/coupons.ts";
import { createPaymentProvider } from "../../shared/paymentSimulator.ts";

/**
 * checkout_create — a pending charge for one plan price, and the URL of the
 * simulated hosted checkout. A promo code is validated here and re-validated by
 * the payment step; the amount stored is the discounted one.
 *
 * Contract: POST /api/v1/me/checkout → { checkout_id, checkout_url, … }
 * Permission: signed_in
 */

/** The coupon state for this checkout, or null when no code was sent. */
async function resolveCoupon(repo, { code, account, price, plan }) {
  const wanted = normalizeCode(code);
  if (!wanted) return null;
  const [coupons, campaigns, redemptions, transactions, subscriptions] = await Promise.all([
    repo.listCoupons(),
    repo.listCampaigns(),
    repo.listRedemptions(),
    repo.listTransactionsByAccount(account.id),
    repo.listSubscriptionsByAccount(account.id),
  ]);
  const hadPaid =
    transactions.some(
      (row) => row.txn_type === "charge" && row.status === "succeeded" && num(row.amount_minor) > 0,
    ) || subscriptions.some((row) => !ENTITLED_STATUSES.includes(row.status) && row.status !== "trialing");
  return validateCoupon({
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
}

// ===== LOGIC (portable) =====
export async function createCheckout(repo, user, input) {
  const priceId = String(input?.plan_price_id ?? "").trim();
  if (!priceId) throw validation("Choose a plan.");
  const account = await accountForUser(repo, user);
  const price = await repo.getPlanPrice(priceId);
  if (!price || price.is_active === false) throw notFound("That plan is no longer available.");
  const plan = await repo.getPlan(price.plan_id);
  if (!plan || plan.is_active === false) throw notFound("That plan is no longer available.");

  const existing = await repo.listSubscriptionsByAccount(account.id);
  const open = existing.find((row) => ENTITLED_STATUSES.includes(row.status));
  if (open) throw conflict("You already have a subscription.", { status: open.status });

  const coupon = await resolveCoupon(repo, {
    code: input?.coupon_code,
    account,
    price,
    plan,
  });
  if (coupon && !coupon.valid) {
    throw conflict(coupon.reason, { reason_code: coupon.reason_code });
  }
  const couponCode = coupon?.valid ? String(coupon.coupon.code) : "";
  const couponSummary = coupon?.valid
    ? {
        code: couponCode,
        coupon_type: coupon.coupon.coupon_type,
        duration_cycles: coupon.duration_cycles,
        cycles_remaining: coupon.cycles_remaining,
        free_days: coupon.free_days,
      }
    : null;

  const settings = await repo.billingSettings();
  const trialUsed = await trialRefused(repo, account.id, settings);
  const priceTrialDays = num(price.trial_days) > 0 && !trialUsed ? num(price.trial_days) : 0;
  const trialDays = Math.max(priceTrialDays, coupon?.valid ? coupon.free_days : 0);

  // A free period takes no money, so it creates no charge record at all. The pay
  // step only saves the payment method; the trial is recorded as a
  // SubscriptionEvent (trial.started) when it starts.
  if (trialDays > 0) {
    return {
      checkout_id: TRIAL_CHECKOUT_ID,
      checkout_url: `/dev/pay/${TRIAL_CHECKOUT_ID}?price=${price.id}${couponCode ? `&coupon=${couponCode}` : ""}`,
      plan_price_id: price.id,
      plan_name: plan.name,
      period: price.period,
      amount_minor: 0,
      currency: price.currency,
      trial: true,
      trial_days: trialDays,
      coupon: couponSummary,
    };
  }

  const original = num(price.amount_minor);
  const discount = coupon?.valid ? Math.min(coupon.discount_minor_first_payment, original) : 0;
  const amount = Math.max(0, original - discount);
  const now = nowIso();
  const rules = price.billing_entity_id
    ? await repo.listTaxRulesByEntity(price.billing_entity_id)
    : [];
  const rule = pickTaxRule(rules, account.country, now);
  const tax = taxFromInclusive(amount, rule?.rate_bps);

  const transaction = await repo.createTransaction({
    account_id: account.id,
    subscription_id: "",
    billing_entity_id: price.billing_entity_id || account.billing_entity_id || "",
    txn_type: "charge",
    amount_minor: amount,
    tax_minor: tax,
    currency: price.currency,
    status: "pending",
    provider: PAYMENT_PROVIDER,
    provider_txn_id: "",
    failure_reason: "",
    occurred_at: now,
    is_simulated: true,
  });
  const provider = createPaymentProvider();
  const { checkout_url } = provider.createCheckout({
    transaction,
    plan_price_id: price.id,
  });

  return {
    checkout_id: transaction.id,
    checkout_url: `${checkout_url}${couponCode ? `&coupon=${couponCode}` : ""}`,
    plan_price_id: price.id,
    plan_name: plan.name,
    period: price.period,
    amount_minor: amount,
    original_minor: original,
    discount_minor: discount,
    tax_minor: tax,
    currency: price.currency,
    trial: false,
    trial_days: 0,
    coupon: couponSummary,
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
    const data = await createCheckout(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});