/**
 * Coupons and offers — portable.
 *
 * Pure validation and discount arithmetic plus the repository the coupon,
 * campaign and checkout functions share. No Base44 import here: the Node.js API
 * reuses this file with its own repository.
 *
 * Rules
 * - A discount reduces a tax-inclusive price; tax is calculated on what is
 *   actually charged, never added on top.
 * - `duration_cycles` says how many payments the discount covers: 1 = the first
 *   payment only, 0 = every payment.
 * - Validation always returns a reason code, so the UI can translate it.
 */
import { addDays, num, toMs } from "./billing.ts";

export const COUPON_TYPES = Object.freeze(["percent", "fixed", "free_period"]);
export const CAMPAIGN_TYPES = Object.freeze(["promotion", "win_back", "seasonal", "partner"]);
export const CAMPAIGN_STATUSES = Object.freeze(["draft", "active", "paused", "ended"]);
export const EXPORT_STATUSES = Object.freeze(["queued", "completed", "failed"]);

export const COUPON_CODE_PATTERN = /^[A-Z0-9]{4,20}$/;
export const COUPON_MAX_BULK = 500;
export const COUPON_MAX_PERCENT = 100;

/** Every rejection reason the UI can translate (`coupons.reason.<code>`). */
export const COUPON_REASONS = Object.freeze({
  not_found: "That code isn't valid.",
  inactive: "That code is no longer available.",
  not_started: "This code isn't active yet.",
  expired: "This code has expired",
  campaign_ended: "This offer has ended",
  wrong_market: "This code isn't valid in your market",
  wrong_plan: "This code isn't valid for this plan",
  wrong_period: "This code isn't valid for this billing period",
  wrong_currency: "This code isn't valid in this currency",
  max_redeemed: "This code has reached its limit",
  already_used: "You have already used this code",
  new_members_only: "This code is for new members only",
});

export function normalizeCode(value) {
  return String(value ?? "").trim().toUpperCase();
}

export function isCouponCode(value) {
  return COUPON_CODE_PATTERN.test(normalizeCode(value));
}

export function couponType(coupon) {
  const type = String(coupon?.coupon_type ?? "");
  return COUPON_TYPES.includes(type) ? type : "percent";
}

/** The discount in minor units for one payment (percent/fixed only). */
export function discountForPrice(coupon, amountMinor) {
  const amount = Math.max(0, Math.round(num(amountMinor)));
  const value = Math.max(0, num(coupon?.value));
  if (couponType(coupon) === "percent") {
    const percent = Math.min(COUPON_MAX_PERCENT, value);
    return Math.min(amount, Math.round((amount * percent) / 100));
  }
  if (couponType(coupon) === "fixed") return Math.min(amount, Math.round(value));
  return 0;
}

/** Free days a free_period coupon adds before the first charge. */
export function freeDays(coupon) {
  return couponType(coupon) === "free_period" ? Math.max(0, Math.round(num(coupon?.value))) : 0;
}

/** Payments still covered after the first one: 0 = every payment. */
export function cyclesAfterFirst(coupon) {
  const cycles = Math.max(0, Math.round(num(coupon?.duration_cycles)));
  return cycles === 0 ? 0 : Math.max(0, cycles - 1);
}

/** The account has ever paid (a succeeded charge of more than zero). */
export function hadPaidSubscription(transactions) {
  return (transactions ?? []).some(
    (row) =>
      row.txn_type === "charge" && row.status === "succeeded" && num(row.amount_minor) > 0,
  );
}

function targetList(value) {
  return (Array.isArray(value) ? value : []).map((entry) => String(entry ?? "").trim()).filter(Boolean);
}

/** Public alias: the code lists a coupon or campaign targets. */
export function targetListOf(value) {
  return targetList(value);
}

function withinWindow(row, nowMs) {
  const from = toMs(row.valid_from);
  const to = toMs(row.valid_to);
  if (Number.isFinite(from) && nowMs < from) return "not_started";
  if (Number.isFinite(to) && nowMs > to) return "expired";
  return "";
}

/**
 * validateCoupon — the single rule set every checkout path shares.
 * Returns { valid, reason_code, reason, coupon, campaign, discount_minor_first_payment,
 * free_days, duration_cycles, cycles_remaining }.
 */
export function validateCoupon({
  coupons = [],
  campaigns = [],
  redemptions = [],
  account = null,
  price = null,
  plan = null,
  hadPaid = false,
  code = "",
  now = new Date().toISOString(),
}) {
  const wanted = normalizeCode(code);
  const reject = (reasonCode) => ({
    valid: false,
    reason_code: reasonCode,
    reason: COUPON_REASONS[reasonCode] ?? COUPON_REASONS.not_found,
    coupon: null,
    campaign: null,
    discount_minor_first_payment: 0,
    free_days: 0,
    duration_cycles: 1,
    cycles_remaining: 0,
    description: "",
  });

  if (!wanted) return reject("not_found");
  const coupon = (coupons ?? []).find((row) => normalizeCode(row.code) === wanted);
  if (!coupon) return reject("not_found");
  if (coupon.is_active === false) return reject("inactive");

  const nowMs = toMs(now) || Date.now();
  const windowReason = withinWindow(coupon, nowMs);
  if (windowReason) return reject(windowReason);

  const campaign = coupon.campaign_id
    ? (campaigns ?? []).find((row) => row.id === coupon.campaign_id) ?? null
    : null;
  if (coupon.campaign_id) {
    if (!campaign || campaign.status !== "active") return reject("campaign_ended");
    const from = toMs(campaign.starts_at);
    const to = toMs(campaign.ends_at);
    if ((Number.isFinite(from) && nowMs < from) || (Number.isFinite(to) && nowMs > to)) {
      return reject("campaign_ended");
    }
  }

  if (price) {
    const markets = targetList(coupon.markets);
    if (markets.length && !markets.includes(String(price.market_code ?? ""))) return reject("wrong_market");
    const plans = targetList(coupon.plan_ids);
    if (plans.length && !plans.includes(String(plan?.code ?? ""))) return reject("wrong_plan");
    const periods = targetList(coupon.periods);
    if (periods.length && !periods.includes(String(price.period ?? ""))) return reject("wrong_period");
    if (
      couponType(coupon) === "fixed" &&
      String(coupon.currency ?? "").trim() &&
      String(coupon.currency).trim() !== String(price.currency ?? "").trim()
    ) {
      return reject("wrong_currency");
    }
  }

  const used = (redemptions ?? []).filter((row) => row.coupon_id === coupon.id);
  const max = Math.round(num(coupon.max_redemptions));
  if (max > 0 && used.length >= max) return reject("max_redeemed");

  const perAccount = Math.max(1, Math.round(num(coupon.per_account_limit, 1)));
  const mine = used.filter((row) => row.account_id === account?.id);
  if (account && mine.length >= perAccount) return reject("already_used");

  if (coupon.is_first_time_only && hadPaid) return reject("new_members_only");

  const discount = price ? discountForPrice(coupon, price.amount_minor) : 0;
  const days = freeDays(coupon);

  return {
    valid: true,
    reason_code: "",
    reason: "",
    coupon,
    campaign,
    discount_minor_first_payment: discount,
    free_days: days,
    duration_cycles: num(coupon.duration_cycles) === 0 ? 0 : Math.max(1, Math.round(num(coupon.duration_cycles, 1))),
    cycles_remaining: cyclesAfterFirst(coupon),
    description: describeCoupon(coupon),
  };
}

/** "20% off" / "149.00 off" / "7 free days" — English fallback for exports. */
export function describeCoupon(coupon) {
  if (couponType(coupon) === "percent") return `${num(coupon.value)}% off`;
  if (couponType(coupon) === "fixed") {
    const units = (num(coupon.value) / 100).toFixed(2);
    return `${coupon.currency ? `${coupon.currency} ` : ""}${units} off`;
  }
  return `${Math.round(num(coupon.value))} free days`;
}

/** The charge after a discount; never below zero. */
export function discountedAmount(amountMinor, discountMinor) {
  return Math.max(0, Math.round(num(amountMinor)) - Math.max(0, Math.round(num(discountMinor))));
}

/** The free-period trial start: `days` from now, no charge today. */
export function freePeriodEnd(now, days) {
  return days > 0 ? addDays(now, days) : "";
}

/**
 * The coupon rows an admin table shows, with usage and campaign attached.
 */
export function couponView(row, { campaign = null, redemptions = [] } = {}) {
  const used = redemptions.filter((entry) => entry.coupon_id === row.id).length;
  return {
    id: row.id,
    code: row.code,
    coupon_type: couponType(row),
    value: num(row.value),
    currency: row.currency ?? "",
    duration_cycles: num(row.duration_cycles),
    max_redemptions: row.max_redemptions ?? null,
    per_account_limit: Math.max(1, Math.round(num(row.per_account_limit, 1))),
    valid_from: row.valid_from ?? "",
    valid_to: row.valid_to ?? "",
    plan_ids: targetList(row.plan_ids),
    periods: targetList(row.periods),
    markets: targetList(row.markets),
    is_first_time_only: Boolean(row.is_first_time_only),
    campaign_id: row.campaign_id ?? "",
    campaign_name: campaign?.name ?? "",
    is_active: row.is_active !== false,
    redemptions: used,
    created_date: row.created_date ?? "",
  };
}

/** Status for the admin table: active, scheduled, expired or inactive. */
export function couponStatus(row, now = new Date().toISOString()) {
  if (row.is_active === false) return "inactive";
  const nowMs = toMs(now) || Date.now();
  const from = toMs(row.valid_from);
  const to = toMs(row.valid_to);
  if (Number.isFinite(to) && nowMs > to) return "expired";
  if (Number.isFinite(from) && nowMs < from) return "scheduled";
  return "active";
}

/** A single-use code for a bulk batch: PREFIX + 8 characters. */
export function bulkCode(prefix, seed) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let value = String(seed);
  let out = "";
  for (let index = 0; index < 8; index += 1) {
    const position = (Number(value) * (index + 7) + index * 13) % alphabet.length;
    out += alphabet[position];
    value = String(Math.floor(Number(value) / 3) + index + 1);
  }
  return normalizeCode(`${prefix}${out}`).slice(0, 20);
}

// ===== REPOSITORY (Base44) =====
export function createCouponRepository(base44) {
  const db = base44.asServiceRole.entities;
  return {
    listCoupons: () => db.Coupon.list("code", 500),
    getCoupon: (id) => db.Coupon.get(id).catch(() => null),
    findCouponByCode: (code) =>
      db.Coupon.filter({ code: normalizeCode(code) }, "-created_date", 1).then((rows) => rows[0] ?? null),
    createCoupon: (data) => db.Coupon.create(data),
    updateCoupon: (id, data) => db.Coupon.update(id, data),

    listCampaigns: () => db.Campaign.list("-created_date", 200),
    getCampaign: (id) => (id ? db.Campaign.get(id).catch(() => null) : null),
    findCampaignBySlug: (slug) =>
      db.Campaign.filter({ landing_slug: String(slug ?? "").trim().toLowerCase() }, "-created_date", 1).then(
        (rows) => rows[0] ?? null,
      ),
    createCampaign: (data) => db.Campaign.create(data),
    updateCampaign: (id, data) => db.Campaign.update(id, data),

    listRedemptions: () => db.CouponRedemption.list("-redeemed_at", 500),
    listRedemptionsByCoupon: (coupon_id) =>
      db.CouponRedemption.filter({ coupon_id }, "-redeemed_at", 500),
    createRedemption: (data) => db.CouponRedemption.create(data),

    listPlans: () => db.Plan.list("sort_order", 100),
    getPlan: (id) => (id ? db.Plan.get(id).catch(() => null) : null),
    listPrices: () => db.PlanPrice.list("amount_minor", 500),
    getPlanPrice: (id) => (id ? db.PlanPrice.get(id).catch(() => null) : null),
    listMarkets: () => db.Market.list("sort_order", 100),

    getAccount: (id) => (id ? db.Account.get(id).catch(() => null) : null),
    findAccountByOwner: (owner_user_id) =>
      db.Account.filter({ owner_user_id }, "-created_date", 1).then((rows) => rows[0] ?? null),
    getUser: (id) => (id ? db.User.get(id).catch(() => null) : null),
    listUsers: () => db.User.list("-created_date", 500),
    listTaxRulesByEntity: (billing_entity_id) =>
      db.TaxRule.filter({ billing_entity_id }, "-created_date", 100),
    listBillingEntities: () => db.BillingEntity.list("legal_name", 100),
    listSubscriptionsByAccount: (account_id) =>
      db.Subscription.filter({ account_id }, "-created_date", 50),
    listTransactionsByAccount: (account_id) =>
      db.Transaction.filter({ account_id }, "-created_date", 200),
    createAudit: (entry) => db.AuditLog.create(entry),
  };
}

export default createCouponRepository;