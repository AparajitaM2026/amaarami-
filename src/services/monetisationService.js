import { adapter } from "@/api/adapter";

/** Admin billing: plans, prices, tax, subscriptions, transactions, invoices, refunds. */
export const monetisationService = {
  listPlans() {
    return adapter.functions.invoke("plans_list", {});
  },

  upsertPlan(data) {
    return adapter.functions.invoke("plan_upsert", data);
  },

  upsertPrice(data) {
    return adapter.functions.invoke("planPrice_upsert", data);
  },

  deactivatePrice(id) {
    return adapter.functions.invoke("planPrice_deactivate", { id });
  },

  listTaxRules() {
    return adapter.functions.invoke("taxRules_list", {});
  },

  upsertTaxRule(data) {
    return adapter.functions.invoke("taxRule_upsert", data);
  },

  seedDefaults() {
    return adapter.functions.invoke("billing_seedDefaults", {});
  },

  listSubscriptions(filters) {
    return adapter.functions.invoke("subscriptions_list", filters ?? {});
  },

  getSubscription(id) {
    return adapter.functions.invoke("subscription_get", { id });
  },

  cancelSubscription({ subscription_id, immediately, reason }) {
    return adapter.functions.invoke("subscription_adminCancel", {
      subscription_id,
      immediately,
      reason,
    });
  },

  extendSubscription({ subscription_id, days }) {
    return adapter.functions.invoke("subscription_adminExtend", { subscription_id, days });
  },

  grantComplimentary({ email, plan_id, days }) {
    return adapter.functions.invoke("subscription_grantComplimentary", { email, plan_id, days });
  },

  devAction({ subscription_id, action }) {
    return adapter.functions.invoke("subscription_devAction", { subscription_id, action });
  },

  listTransactions(filters) {
    return adapter.functions.invoke("transactions_list", filters ?? {});
  },

  listInvoices(filters) {
    return adapter.functions.invoke("invoices_list", filters ?? {});
  },

  getInvoice(id) {
    return adapter.functions.invoke("invoice_get", { id });
  },

  listRefunds(filters) {
    return adapter.functions.invoke("refunds_list", filters ?? {});
  },

  requestRefund({ transaction_id, amount_minor, reason }) {
    return adapter.functions.invoke("refund_request", { transaction_id, amount_minor, reason });
  },

  approveRefund(refund_id) {
    return adapter.functions.invoke("refund_approve", { refund_id });
  },

  rejectRefund(refund_id, reason) {
    return adapter.functions.invoke("refund_reject", { refund_id, reason });
  },

  /* ---- coupons and offer campaigns ---- */

  listCoupons(filters) {
    return adapter.functions.invoke("coupons_list", filters ?? {});
  },

  upsertCoupon(data) {
    return adapter.functions.invoke("coupon_upsert", data);
  },

  deactivateCoupon(id) {
    return adapter.functions.invoke("coupon_deactivate", { id });
  },

  bulkGenerateCoupons({ prefix, count, template }) {
    return adapter.functions.invoke("coupons_bulkGenerate", { prefix, count, template });
  },

  listRedemptions({ coupon_id, page = 1, page_size = 25 }) {
    return adapter.functions.invoke("coupon_redemptions", { coupon_id, page, page_size });
  },

  listCampaigns(filters) {
    return adapter.functions.invoke("campaigns_list", filters ?? {});
  },

  upsertCampaign(data) {
    return adapter.functions.invoke("campaign_upsert", data);
  },

  changeCampaignStatus(id, status) {
    return adapter.functions.invoke("campaign_changeStatus", { id, status });
  },
};

export default monetisationService;