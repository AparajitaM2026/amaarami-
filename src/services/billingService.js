import { adapter } from "@/api/adapter";

/**
 * Billing for the signed-in subscriber. Components never reach the adapter's
 * entity calls; every write goes through a backend function.
 */
export const billingService = {
  /** → { market_code, currency, plans, tax_note, current } */
  plans(country) {
    return adapter.functions.invoke("plans_listForMe", { country });
  },

  /** → a Razorpay order to open on the page, or a Stripe page to go to */
  createCheckout(plan_price_id) {
    return adapter.functions.invoke("checkout_create", { plan_price_id });
  },

  /** → { status, ad_free_until } once the provider says the payment is complete */
  confirmCheckout(payload) {
    return adapter.functions.invoke("checkout_confirm", payload);
  },

  /** → { valid, reason_code, discount_minor, total_minor, tax_minor, … } */
  previewCoupon({ code, plan_price_id }) {
    return adapter.functions.invoke("coupon_preview", { code, plan_price_id });
  },

  checkout({ checkout_id, plan_price_id }) {
    return adapter.functions.invoke("checkout_get", { checkout_id, plan_price_id });
  },

  simulateOutcome({ checkout_id, plan_price_id, outcome, method_type, coupon_code }) {
    return adapter.functions.invoke("payment_simulateOutcome", {
      checkout_id,
      plan_price_id,
      outcome,
      method_type,
      coupon_code,
    });
  },

  /** → { subscription, entitlement, payment_method } */
  subscription() {
    return adapter.functions.invoke("subscription_getMine", {});
  },

  cancel(reason) {
    return adapter.functions.invoke("subscription_cancel", { reason });
  },

  reactivate() {
    return adapter.functions.invoke("subscription_reactivate", {});
  },

  changePlan({ plan_price_id, confirm = false }) {
    return adapter.functions.invoke("subscription_changePlan", { plan_price_id, confirm });
  },

  paymentMethods() {
    return adapter.functions.invoke("paymentMethod_update", {});
  },

  setPaymentMethod(method_type) {
    return adapter.functions.invoke("paymentMethod_update", { method_type });
  },

  history() {
    return adapter.functions.invoke("billing_history", {});
  },

  invoice(id) {
    return adapter.functions.invoke("invoice_get", { id });
  },
};

export default billingService;