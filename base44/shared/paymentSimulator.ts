/**
 * PaymentProvider — the simulator.
 *
 * Pure interface plus simulator: no Base44 import, no card data anywhere. A
 * checkout is a URL to /dev/pay/:checkout_id; every outcome is a SIGNED event
 * that travels through the P03 integration pipeline (identity, idempotency,
 * stored record) and is applied by the billing repository.
 */
import { notFound } from "./accounts.ts";
import { canonicalPayload, hmacHex, receiveEvent } from "./integration.ts";
import { PAYMENT_PROVIDER, nowIso, num } from "./billing.ts";

/** The four simulated instruments. Never a card number, CVV or account number. */
export const SIMULATED_METHODS = Object.freeze([
  { method_type: "card", brand: "Visa", last4: "4242", label_key: "billing.method.card" },
  { method_type: "upi", brand: "UPI", last4: "", label_key: "billing.method.upi" },
  { method_type: "wallet", brand: "Wallet", last4: "", label_key: "billing.method.wallet" },
  {
    method_type: "mobile_money",
    brand: "Mobile money",
    last4: "",
    label_key: "billing.method.mobile_money",
  },
]);

function randomRef(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

/** The PaymentProvider simulator. */
export function createPaymentProvider({ renewalOutcome = "success" } = {}) {
  return {
    name: PAYMENT_PROVIDER,
    /** → the simulated hosted checkout for a pending transaction. */
    createCheckout({ transaction, plan_price_id }) {
      return {
        checkout_url: `/dev/pay/${transaction.id}${plan_price_id ? `?price=${plan_price_id}` : ""}`,
      };
    },
    /** Renewals succeed or fail from dev.payment_simulator_renewal_outcome. */
    chargeSavedMethod({ amount_minor, currency }) {
      return {
        outcome: String(renewalOutcome).toLowerCase() === "fail" ? "failed" : "succeeded",
        provider_txn_id: randomRef("sim"),
        amount_minor: num(amount_minor),
        currency,
      };
    },
    refund({ amount_minor }) {
      return { provider_refund_id: randomRef("simr"), amount_minor: num(amount_minor) };
    },
    /** The webhook body → the fields the billing service reads. */
    parseWebhook(record) {
      return record?.payload ?? {};
    },
  };
}

export function paymentEventInput({ type, external_id, payload }) {
  return {
    provider: PAYMENT_PROVIDER,
    capability: "payments",
    event_type: type,
    external_id,
    payload,
  };
}

/** Sign and run one payment event through the P03 pipeline. */
export async function emitPaymentEvent(repo, event, secret) {
  const signature = await hmacHex(secret, canonicalPayload(event));
  return receiveEvent(repo, { ...event, signature }, { secret, nowIso: nowIso() });
}

/**
 * chargeRenewal — the renewal charge for one subscription, through the
 * simulator and the same signed pipeline as a webhook.
 */
export async function chargeRenewal(repo, subscription, { secret, planPriceId }) {
  const settings = await repo.billingSettings();
  const priceId = planPriceId || subscription.pending_plan_price_id || subscription.plan_price_id;
  const price = await repo.getPlanPrice(priceId);
  if (!price) throw notFound("The plan price no longer exists.");
  const now = nowIso();
  // A multi-payment coupon still reduces this renewal (cycles_remaining > 0);
  // −1 marks "every payment".
  const redemptions = await repo.listRedemptionsBySubscription(subscription.id);
  const coupon = redemptions.find(
    (row) => num(row.cycles_remaining) > 0 || num(row.cycles_remaining) === -1,
  );
  const discount = coupon ? Math.min(num(coupon.discount_minor), num(price.amount_minor)) : 0;
  const amount = Math.max(0, num(price.amount_minor) - discount);
  const transaction = await repo.createTransaction({
    account_id: subscription.account_id,
    subscription_id: subscription.id,
    billing_entity_id: price.billing_entity_id ?? "",
    txn_type: "charge",
    amount_minor: amount,
    tax_minor: 0,
    currency: price.currency,
    status: "pending",
    provider: PAYMENT_PROVIDER,
    provider_txn_id: "",
    failure_reason: "",
    occurred_at: now,
    is_simulated: true,
  });
  const provider = createPaymentProvider({ renewalOutcome: settings.renewal_outcome });
  const charge = provider.chargeSavedMethod({
    amount_minor: amount,
    currency: price.currency,
  });
  const event = paymentEventInput({
    type: charge.outcome === "failed" ? "payment.failed" : "payment.succeeded",
    external_id: `renewal_${transaction.id}`,
    payload: {
      purpose: "renewal",
      transaction_id: transaction.id,
      subscription_id: subscription.id,
      plan_price_id: price.id,
      provider_txn_id: charge.provider_txn_id,
      failure_reason: "The renewal payment was declined.",
      ...(discount > 0 ? { coupon: { discount_minor: discount } } : {}),
    },
  });
  const result = await emitPaymentEvent(repo, event, secret);
  return {
    transaction_id: transaction.id,
    outcome: charge.outcome,
    processing_status: result.record?.processing_status ?? "",
    duplicate: Boolean(result.duplicate),
  };
}

export default createPaymentProvider;