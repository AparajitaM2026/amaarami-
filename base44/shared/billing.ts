/**
 * Billing — portable.
 *
 * Plans, prices, tax, invoices and the ONE subscription state machine. Pure
 * functions plus a repository factory: no Base44 import, so the Node.js API
 * reuses this file untouched.
 *
 * Money is an integer amount_minor with an ISO 4217 currency. Amounts are TAX
 * INCLUSIVE: tax_minor = round(amount * rate / (10000 + rate)).
 */
import {
  conflict,
  forbidden,
  notFound,
  serverError,
  validation,
} from "./accounts.ts";
import { listResult } from "./list.ts";

/* ============================== LOGIC (portable) ========================= */

export const PLAN_PERIODS = Object.freeze(["monthly", "quarterly", "semi_annual", "annual"]);
/** Months in one billing period: 1, 3, 6 and 12. */
export const PERIOD_MONTHS = Object.freeze({
  monthly: 1,
  quarterly: 3,
  semi_annual: 6,
  annual: 12,
});
export const MAX_QUALITIES = Object.freeze(["sd", "hd", "fhd", "uhd"]);
export const SUBSCRIPTION_STATUSES = Object.freeze([
  "trialing",
  "active",
  "past_due",
  "grace",
  "cancelled",
  "expired",
]);
export const ENTITLED_STATUSES = Object.freeze(["trialing", "active", "past_due", "grace"]);
export const SUBSCRIPTION_SOURCES = Object.freeze(["web", "admin", "gift", "telco", "b2b"]);
export const PAYMENT_METHOD_TYPES = Object.freeze([
  "card",
  "upi",
  "wallet",
  "bank_transfer",
  "mobile_money",
]);
export const TXN_TYPES = Object.freeze(["charge", "refund"]);
export const TXN_STATUSES = Object.freeze(["pending", "succeeded", "failed"]);
export const REFUND_STATUSES = Object.freeze(["requested", "approved", "processed", "rejected"]);

export const PERIOD_DAYS = Object.freeze({
  monthly: 30,
  quarterly: 90,
  semi_annual: 180,
  annual: 365,
});
export const DAY_MS = 24 * 60 * 60 * 1000;
export const PAYMENT_PROVIDER = "payment_simulator";

/**
 * The checkout id of a free trial. A trial moves no money, so it has no charge
 * transaction at all: the pay step is keyed on this constant and the trial is
 * recorded as a SubscriptionEvent instead.
 */
export const TRIAL_CHECKOUT_ID = "trial";

export const BILLING_SETTING_KEYS = Object.freeze({
  trial_requires_payment_method: "billing.trial_requires_payment_method",
  one_trial_per_account: "billing.one_trial_per_account",
  retry_schedule_days: "billing.retry_schedule_days",
  grace_days: "billing.grace_days",
  renewal_outcome: "dev.payment_simulator_renewal_outcome",
});

export const DEFAULT_BILLING_SETTINGS = Object.freeze({
  trial_requires_payment_method: true,
  one_trial_per_account: true,
  retry_schedule_days: [1, 3, 5],
  grace_days: 7,
  renewal_outcome: "success",
});

export function nowIso() {
  return new Date().toISOString();
}

export function num(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function toMs(value) {
  if (value === null || value === undefined || value === "") return NaN;
  // Numbers (epoch ms) and Dates must pass straight through: the day helpers
  // build a key from a timestamp, and stringifying it produced an empty day.
  if (typeof value === "number") return Number.isFinite(value) ? value : NaN;
  if (value instanceof Date) return value.getTime();
  const text = String(value);
  const parsed = Date.parse(/(z|[+-]\d\d:?\d\d)$/i.test(text) ? text : `${text}Z`);
  return Number.isFinite(parsed) ? parsed : Date.parse(text);
}

export function addDays(iso, days) {
  const base = Number.isFinite(toMs(iso)) ? toMs(iso) : Date.now();
  return new Date(base + num(days) * DAY_MS).toISOString();
}

export function periodDays(period) {
  return PERIOD_DAYS[period] ?? PERIOD_DAYS.monthly;
}

/** Months in a period (1, 3, 6 or 12) — used for the per-month price shown. */
export function periodMonths(period) {
  return PERIOD_MONTHS[period] ?? PERIOD_MONTHS.monthly;
}

/** Tax contained in a tax-inclusive amount, integer arithmetic. */
export function taxFromInclusive(amountMinor, rateBps) {
  const amount = Math.max(0, Math.round(num(amountMinor)));
  const rate = Math.max(0, Math.round(num(rateBps)));
  if (!rate) return 0;
  return Math.round((amount * rate) / (10000 + rate));
}

/** The rule for a country, falling back to the entity's default (country ""). */
export function pickTaxRule(rules, country, atIso) {
  const at = num(toMs(atIso), Date.now());
  const live = (rules ?? []).filter((rule) => {
    const from = toMs(rule.applies_from);
    const to = toMs(rule.applies_to);
    if (Number.isFinite(from) && at < from) return false;
    if (Number.isFinite(to) && at > to) return false;
    return true;
  });
  const code = String(country ?? "").toUpperCase();
  return (
    live.find((rule) => String(rule.country ?? "").toUpperCase() === code) ??
    live.find((rule) => !String(rule.country ?? "").trim()) ??
    null
  );
}

export function invoiceNumber(prefix, year, sequence) {
  const head = String(prefix || "INV").toUpperCase();
  return `${head}-${year}-${String(sequence).padStart(6, "0")}`;
}

/** The plan an account is entitled to, or nothing. */
export function resolveEntitlement(subscription, plan) {
  const entitled = Boolean(subscription) && ENTITLED_STATUSES.includes(subscription.status);
  return {
    is_entitled: entitled,
    status: subscription?.status ?? "none",
    tier_rank: entitled ? num(plan?.tier_rank, 0) : 0,
    max_profiles: entitled ? num(plan?.max_profiles, 0) : 0,
    max_streams: entitled ? num(plan?.max_streams, 0) : 0,
    max_devices: entitled ? num(plan?.max_devices, 0) : 0,
    max_quality: entitled ? plan?.max_quality ?? "sd" : "",
    downloads_allowed: entitled ? Boolean(plan?.downloads_allowed) : false,
    payment_failed: subscription?.status === "past_due" || subscription?.status === "grace",
  };
}

export function planView(plan, prices = []) {
  if (!plan) return null;
  return {
    id: plan.id,
    code: plan.code,
    name: plan.name,
    description: plan.description ?? "",
    tier_rank: num(plan.tier_rank, 1),
    max_profiles: num(plan.max_profiles),
    max_streams: num(plan.max_streams),
    max_devices: num(plan.max_devices),
    max_quality: plan.max_quality ?? "sd",
    downloads_allowed: Boolean(plan.downloads_allowed),
    is_active: plan.is_active !== false,
    sort_order: num(plan.sort_order),
    highlight_label: plan.highlight_label ?? "",
    prices: prices.map(priceView),
  };
}

export function priceView(price) {
  if (!price) return null;
  return {
    id: price.id,
    plan_id: price.plan_id,
    market_code: price.market_code,
    billing_entity_id: price.billing_entity_id ?? "",
    currency: price.currency,
    period: price.period,
    amount_minor: num(price.amount_minor),
    is_tax_inclusive: price.is_tax_inclusive !== false,
    trial_days: num(price.trial_days),
    is_active: price.is_active !== false,
  };
}

export function subscriptionView(subscription, plan, price) {
  if (!subscription) return null;
  return {
    id: subscription.id,
    account_id: subscription.account_id,
    plan_price_id: subscription.plan_price_id,
    status: subscription.status,
    source: subscription.source ?? "web",
    current_period_start: subscription.current_period_start ?? "",
    current_period_end: subscription.current_period_end ?? "",
    trial_end: subscription.trial_end ?? "",
    grace_end: subscription.grace_end ?? "",
    cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
    cancelled_at: subscription.cancelled_at ?? "",
    cancel_reason: subscription.cancel_reason ?? "",
    pending_plan_price_id: subscription.pending_plan_price_id ?? "",
    retry_count: num(subscription.retry_count),
    next_retry_at: subscription.next_retry_at ?? "",
    is_simulated: subscription.is_simulated !== false,
    provider: subscription.provider ?? PAYMENT_PROVIDER,
    plan: planView(plan),
    price: priceView(price),
    entitlement: resolveEntitlement(subscription, plan),
  };
}

/* ---------------------------- settings parsing --------------------------- */

function parseValue(row, fallback) {
  const raw = row?.value;
  if (raw === undefined || raw === null || raw === "") return fallback;
  const type = row?.value_type ?? typeof fallback;
  if (type === "json") {
    try {
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }
  if (type === "number") return num(raw, fallback);
  if (type === "boolean") return String(raw) === "true";
  return String(raw);
}

export function readBillingSettings(rows) {
  const byKey = new Map((rows ?? []).map((row) => [row.key, row]));
  const value = (name, fallback) => parseValue(byKey.get(BILLING_SETTING_KEYS[name]), fallback);
  const schedule = value("retry_schedule_days", DEFAULT_BILLING_SETTINGS.retry_schedule_days);
  return {
    trial_requires_payment_method: value(
      "trial_requires_payment_method",
      DEFAULT_BILLING_SETTINGS.trial_requires_payment_method,
    ),
    one_trial_per_account: value(
      "one_trial_per_account",
      DEFAULT_BILLING_SETTINGS.one_trial_per_account,
    ),
    retry_schedule_days: Array.isArray(schedule) && schedule.length
      ? schedule.map((day) => Math.max(1, num(day, 1)))
      : [...DEFAULT_BILLING_SETTINGS.retry_schedule_days],
    grace_days: Math.max(1, value("grace_days", DEFAULT_BILLING_SETTINGS.grace_days)),
    renewal_outcome: String(
      value("renewal_outcome", DEFAULT_BILLING_SETTINGS.renewal_outcome),
    ).toLowerCase(),
  };
}

/* --------------------------- state transitions --------------------------- */

/** First period after a paid checkout, or a trial when the price allows one. */
export function startPatch({ price, now, trialAllowed }) {
  const trialDays = trialAllowed ? num(price?.trial_days) : 0;
  if (trialDays > 0) {
    const end = addDays(now, trialDays);
    return {
      status: "trialing",
      current_period_start: now,
      current_period_end: end,
      trial_end: end,
      grace_end: "",
    };
  }
  return {
    status: "active",
    current_period_start: now,
    current_period_end: addDays(now, periodDays(price?.period)),
    trial_end: "",
    grace_end: "",
  };
}

/** A successful renewal: the next full period starts now. */
export function renewalPatch({ price, now }) {
  return {
    status: "active",
    current_period_start: now,
    current_period_end: addDays(now, periodDays(price?.period)),
    grace_end: "",
    next_retry_at: "",
    retry_count: 0,
    cancel_at_period_end: false,
  };
}

/** A failed charge: retry per schedule, then grace, then expiry. */
export function failurePatch({ subscription, settings, now }) {
  const schedule = settings?.retry_schedule_days ?? DEFAULT_BILLING_SETTINGS.retry_schedule_days;
  const nextCount = num(subscription?.retry_count) + 1;
  if (nextCount <= schedule.length) {
    return {
      status: "past_due",
      retry_count: nextCount,
      next_retry_at: addDays(now, schedule[nextCount - 1]),
      grace_end: "",
    };
  }
  return {
    status: "grace",
    retry_count: nextCount,
    next_retry_at: "",
    grace_end: addDays(now, num(settings?.grace_days, DEFAULT_BILLING_SETTINGS.grace_days)),
  };
}

/** The prorated difference for the remaining days of the current period. */
export function prorationPreview({ subscription, currentPrice, newPrice, now }) {
  const end = toMs(subscription?.current_period_end);
  const start = toMs(subscription?.current_period_start);
  const total = periodDays(currentPrice?.period);
  const totalMs = Math.max(total * DAY_MS, (Number.isFinite(end) && Number.isFinite(start) ? end - start : total * DAY_MS));
  const leftMs = Math.max(0, Math.min(totalMs, (Number.isFinite(end) ? end : Date.now()) - num(toMs(now), Date.now())));
  const remainingDays = Math.ceil(leftMs / DAY_MS);
  const difference = num(newPrice?.amount_minor) - num(currentPrice?.amount_minor);
  const amount = Math.max(0, Math.round((difference * leftMs) / totalMs));
  return {
    amount_minor: amount,
    currency: newPrice?.currency ?? currentPrice?.currency ?? "",
    remaining_days: remainingDays,
    period_days: total,
    difference_minor: difference,
  };
}

export function isUpgrade(currentPlan, newPlan) {
  return num(newPlan?.tier_rank) > num(currentPlan?.tier_rank);
}

/* ------------------------------- views ---------------------------------- */

export function paginate(rows, { page = 1, page_size = 25 } = {}) {
  const size = Math.min(100, Math.max(1, num(page_size, 25)));
  const index = Math.max(1, num(page, 1));
  return listResult(rows.slice((index - 1) * size, index * size), index, size);
}

/** The subscription summary the subscriber pages and the guard read. */
export async function loadMine(repo, user) {
  const account = await accountForUser(repo, user);
  const { subscription, price, plan, entitlement } = await activeSubscription(repo, account.id);
  const method = await repo.findPaymentMethod(account.id);
  // An active coupon still reducing payments shows on the Billing tab.
  const redemptions = subscription
    ? await repo.listRedemptionsBySubscription(subscription.id)
    : [];
  const activeRedemption =
    redemptions.find((row) => num(row.cycles_remaining) > 0 || num(row.cycles_remaining) === -1) ??
    null;
  const coupon = activeRedemption ? await repo.getCoupon(activeRedemption.coupon_id) : null;
  return {
    account: { id: account.id, country: account.country ?? "", market_code: account.market_code ?? "" },
    subscription: subscriptionView(subscription, plan, price),
    entitlement,
    discount: activeRedemption
      ? {
          code: coupon?.code ?? "",
          coupon_type: coupon?.coupon_type ?? "",
          value: num(coupon?.value),
          currency: activeRedemption.currency ?? "",
          discount_minor: num(activeRedemption.discount_minor),
          cycles_remaining: num(activeRedemption.cycles_remaining),
        }
      : null,
    payment_method: method
      ? {
          method_type: method.method_type,
          brand: method.brand ?? "",
          last4: method.last4 ?? "",
          expiry_month: num(method.expiry_month),
          expiry_year: num(method.expiry_year),
          is_simulated: method.is_simulated !== false,
        }
      : null,
  };
}

export async function accountForUser(repo, user) {
  if (!user?.id) throw forbidden("Sign in to continue.");
  const account = user.account_id
    ? await repo.getAccount(user.account_id)
    : await repo.findAccountByOwner(user.id);
  if (!account) throw notFound("This account has not been set up yet.");
  return account;
}

/** The account's current subscription (any status) with its plan and price. */
export async function activeSubscription(repo, accountId) {
  const rows = await repo.listSubscriptionsByAccount(accountId);
  const subscription =
    rows.find((row) => ENTITLED_STATUSES.includes(row.status)) ?? rows[0] ?? null;
  const price = subscription ? await repo.getPlanPrice(subscription.plan_price_id) : null;
  const plan = price ? await repo.getPlan(price.plan_id) : null;
  return { subscription, price, plan, entitlement: resolveEntitlement(subscription, plan) };
}

/** An account may trial once, when the setting says so. */
export async function trialRefused(repo, accountId, settings) {
  if (!settings.one_trial_per_account) return false;
  const rows = await repo.listSubscriptionsByAccount(accountId);
  return rows.some((row) => Boolean(String(row.trial_end ?? "").trim()));
}

export async function recordEvent(repo, subscription, { type, from, to, source, payload }) {
  return repo.createSubscriptionEvent({
    subscription_id: subscription.id,
    event_type: type,
    from_status: from ?? "",
    to_status: to ?? "",
    source,
    payload: payload ?? {},
  });
}

export function auditRow(user, { action, entity_type, entity_id, before = null, after = null }) {
  return {
    actor_user_id: user?.id ?? "system",
    actor_role: user?.role ?? "system",
    view_as_role: user?.view_as_role_name ?? "",
    action,
    entity_type,
    entity_id,
    before,
    after,
    ip: "",
    occurred_at: nowIso(),
  };
}

/** Apply a state patch, write the event and (for people) the audit entry. */
export async function transition(repo, subscription, patch, meta) {
  const updated = await repo.updateSubscription(subscription.id, patch);
  if (meta?.event) {
    await recordEvent(repo, updated, {
      type: meta.event,
      from: subscription.status,
      to: updated.status,
      source: meta.source ?? "system",
      payload: meta.payload ?? {},
    });
  }
  if (meta?.audit && meta?.actor) {
    await repo.createAudit(
      auditRow(meta.actor, {
        action: meta.audit,
        entity_type: "Subscription",
        entity_id: updated.id,
        before: { status: subscription.status },
        after: { status: updated.status },
      }),
    );
  }
  return updated;
}

/* ------------------------------ invoices -------------------------------- */

/** Allocate the next invoice number safely (re-read and retry on conflict). */
export async function nextInvoiceNumber(repo, billingEntityId, atIso) {
  const year = new Date(num(toMs(atIso), Date.now())).getUTCFullYear();
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const billing = await repo.getBilling(billingEntityId);
    if (!billing) throw notFound("The billing company is missing.");
    const sequence = Math.max(1, num(billing.next_invoice_no, 1));
    const updated = await repo.updateBilling(billing.id, { next_invoice_no: sequence + 1 });
    if (num(updated?.next_invoice_no) === sequence + 1) {
      return invoiceNumber(billing.invoice_prefix, year, sequence);
    }
  }
  throw serverError("Could not allocate an invoice number.");
}

/**
 * Issue the invoice for a succeeded charge, with the tax contained in it.
 * A coupon discount is stated as its own line: the gross amount is
 * `total + discount`, the customer pays `total`.
 */
export async function issueInvoice(
  repo,
  { transaction, account, user, tax, rule, now, creditNote = false, discount = 0, couponCode = "", planName = "" },
) {
  const billing = await repo.getBilling(transaction.billing_entity_id);
  if (!billing) throw notFound("The billing company is missing.");
  const invoice_no = await nextInvoiceNumber(repo, billing.id, now);
  const total = num(transaction.amount_minor);
  const discountMinor = Math.max(0, num(discount));
  const gross = total + discountMinor;
  const taxMinor = Math.max(0, num(tax));
  const label = planName ? `Subscription payment · ${planName}` : "Subscription payment";
  const line_description = creditNote
    ? "Refund credit note"
    : couponCode
      ? `${label} — ${couponCode} (−${(discountMinor / 100).toFixed(2)})`
      : label;
  return repo.createInvoice({
    transaction_id: transaction.id,
    billing_entity_id: billing.id,
    invoice_no,
    issued_at: now,
    customer_name: user?.full_name ?? user?.email ?? "",
    customer_email: user?.email ?? "",
    customer_country: String(account?.country ?? "").toUpperCase(),
    line_description,
    subtotal_minor: gross - taxMinor,
    tax_minor: taxMinor,
    total_minor: total,
    currency: transaction.currency,
    tax_breakdown: {
      tax_name: rule?.tax_name ?? "Tax",
      rate_bps: num(rule?.rate_bps),
      amount_minor: taxMinor,
      ...(couponCode ? { coupon_code: couponCode, discount_minor: discountMinor } : {}),
    },
    is_credit_note: Boolean(creditNote),
    is_simulated: true,
  });
}

/* --------------------------- payment application ------------------------- */

/**
 * The subscriber-facing plans for one market. A plan is listed only when it has
 * an active price in that market: a missing price means the plan is not on sale
 * there, never that another market's price applies.
 */
export async function listPlansForMarket(repo, marketCode) {
  const [plans, prices] = await Promise.all([repo.listPlans(), repo.listPrices()]);
  const code = String(marketCode ?? "GLOBAL").toUpperCase();
  const scoped = prices.filter((price) => String(price.market_code).toUpperCase() === code);
  const byPlan = new Map();
  for (const price of scoped) {
    if (price.is_active === false) continue;
    const rows = byPlan.get(price.plan_id) ?? [];
    rows.push(price);
    byPlan.set(price.plan_id, rows);
  }
  for (const rows of byPlan.values()) {
    rows.sort((left, right) => PLAN_PERIODS.indexOf(left.period) - PLAN_PERIODS.indexOf(right.period));
  }
  return plans
    .filter((plan) => plan.is_active !== false && byPlan.has(plan.id))
    .sort((left, right) => num(left.sort_order) - num(right.sort_order) || num(left.tier_rank) - num(right.tier_rank))
    .map((plan) => planView(plan, byPlan.get(plan.id)));
}

/**
 * Stores the simulated instrument a checkout used. Never receives card data —
 * only the provider's own reference and the display fields.
 */
export async function saveCheckoutMethod(repo, accountId, payload, reference = "") {
  if (!payload?.method_type) return null;
  const fields = {
    method_type: payload.method_type,
    brand: String(payload.brand ?? ""),
    last4: String(payload.last4 ?? ""),
    provider_method_ref: `pm_${reference || payload.method_type}`,
    is_default: true,
  };
  const existing = await repo.findPaymentMethod(accountId);
  if (existing) return repo.updatePaymentMethod(existing.id, fields);
  return repo.createPaymentMethod({
    account_id: accountId,
    provider: PAYMENT_PROVIDER,
    ...fields,
    expiry_month: num(payload.expiry_month),
    expiry_year: num(payload.expiry_year),
    is_simulated: true,
  });
}

/**
 * Applies a signed payment event. Idempotent: a transaction that is no longer
 * pending is ignored, so a repeated webhook never charges or invoices twice.
 */
export async function applyPaymentEvent(repo, record, atIso) {
  const payload = record?.payload ?? {};
  const transactionId = String(payload.transaction_id ?? "");
  const purpose = String(payload.purpose ?? "checkout");
  const eventType = String(record?.event_type ?? "");
  if (!transactionId) throw new Error("The payment event names no transaction.");

  const transaction = await repo.getTransaction(transactionId);
  if (!transaction) throw new Error("Unknown transaction.");
  const now = atIso || nowIso();
  if (eventType === "payment.pending") return { ignored: true, reason: "pending" };
  if (transaction.status !== "pending") return { ignored: true, reason: "already_settled" };

  if (eventType === "payment.failed") {
    await repo.updateTransaction(transaction.id, {
      status: "failed",
      failure_reason: String(payload.failure_reason ?? "The payment was declined."),
      occurred_at: now,
    });
    if (purpose === "renewal" && payload.subscription_id) {
      const subscription = await repo.getSubscription(String(payload.subscription_id));
      if (subscription) {
        const settings = await repo.billingSettings();
        const patch = failurePatch({ subscription, settings, now });
        const updated = await transition(repo, subscription, patch, {
          event: "payment.failed",
          source: "webhook",
          payload: { transaction_id: transaction.id, to: patch.status },
        });
        await repo.createAudit(
          auditRow(null, {
            action: "subscription.payment_failed",
            entity_type: "Subscription",
            entity_id: updated.id,
            before: { status: subscription.status },
            after: { status: updated.status },
          }),
        );
      }
    }
    return { applied: "failed" };
  }

  // payment.succeeded
  const account = await repo.getAccount(transaction.account_id);
  const user = account ? await repo.getUser(account.owner_user_id) : null;
  const billingEntityId = transaction.billing_entity_id || account?.billing_entity_id || "";
  const rules = await repo.listTaxRulesByEntity(billingEntityId);
  const rule = pickTaxRule(rules, account?.country, now);
  const tax = taxFromInclusive(transaction.amount_minor, rule?.rate_bps);
  const settled = await repo.updateTransaction(transaction.id, {
    status: "succeeded",
    tax_minor: tax,
    occurred_at: now,
    provider_txn_id: String(payload.provider_txn_id ?? `sim_${transaction.id}`),
  });

  let subscription = null;
  if (purpose === "checkout") {
    const price = await repo.getPlanPrice(String(payload.plan_price_id ?? ""));
    if (!price) throw new Error("The checkout price no longer exists.");
    const start = startPatch({ price, now, trialAllowed: payload.trial === true });
    subscription = await repo.createSubscription({
      account_id: transaction.account_id,
      plan_price_id: price.id,
      status: start.status,
      current_period_start: start.current_period_start,
      current_period_end: start.current_period_end,
      trial_end: start.trial_end,
      grace_end: "",
      cancel_at_period_end: false,
      cancelled_at: "",
      cancel_reason: "",
      pending_plan_price_id: "",
      source: SUBSCRIPTION_SOURCES.includes(payload.source) ? payload.source : "web",
      provider: PAYMENT_PROVIDER,
      provider_subscription_id: `sub_${transaction.id}`,
      retry_count: 0,
      next_retry_at: "",
      is_simulated: true,
    });
    await repo.updateTransaction(settled.id, { subscription_id: subscription.id });
    // The instrument is saved from the payload; a trial saves it without any
    // transaction at all (see payment_simulateOutcome).
    await saveCheckoutMethod(repo, transaction.account_id, payload, transaction.id);
    // A code applied at checkout is redeemed here, once the payment settled.
    if (payload.coupon?.coupon_id) {
      await repo.createRedemption({
        coupon_id: String(payload.coupon.coupon_id),
        account_id: transaction.account_id,
        subscription_id: subscription.id,
        discount_minor: num(payload.coupon.discount_minor),
        currency: transaction.currency,
        cycles_remaining: num(payload.coupon.cycles_remaining),
        redeemed_at: now,
      });
    }
    await recordEvent(repo, subscription, {
      type: start.status === "trialing" ? "trial.started" : "subscription.activated",
      from: "",
      to: start.status,
      source: "webhook",
      payload: {
        transaction_id: settled.id,
        plan_price_id: price.id,
        ...(payload.coupon?.code ? { coupon_code: String(payload.coupon.code) } : {}),
      },
    });
  }

  if (purpose === "renewal" || purpose === "proration") {
    const current = await repo.getSubscription(String(payload.subscription_id ?? ""));
    if (!current) throw new Error("The subscription no longer exists.");
    const price = await repo.getPlanPrice(
      String(payload.plan_price_id ?? current.pending_plan_price_id ?? current.plan_price_id),
    );
    if (!price) throw new Error("The plan price no longer exists.");
    const patch =
      purpose === "proration"
        ? {
            status: "active",
            plan_price_id: price.id,
            pending_plan_price_id: "",
            grace_end: "",
            next_retry_at: "",
            retry_count: 0,
          }
        : renewalPatch({ price, now });
    subscription = await transition(repo, current, patch, {
      event: purpose === "proration" ? "plan.changed" : "subscription.renewed",
      source: "webhook",
      payload: { transaction_id: settled.id, plan_price_id: price.id },
    });
    await repo.createAudit(
      auditRow(null, {
        action: purpose === "proration" ? "subscription.plan_changed" : "subscription.renewed",
        entity_type: "Subscription",
        entity_id: subscription.id,
        before: { plan_price_id: current.plan_price_id, status: current.status },
        after: { plan_price_id: subscription.plan_price_id, status: subscription.status },
      }),
    );
    // A multi-payment discount consumes one cycle per renewal.
    if (purpose === "renewal") {
      const redemptions = await repo.listRedemptionsBySubscription(subscription.id);
      const active = redemptions.find((row) => num(row.cycles_remaining) > 0);
      if (active) {
        await repo.updateRedemption(active.id, {
          cycles_remaining: Math.max(0, num(active.cycles_remaining) - 1),
        });
      }
    }
  }

  if (num(settled.amount_minor) > 0 && subscription) {
    const invoicePrice = await repo.getPlanPrice(subscription.plan_price_id);
    const invoicePlan = invoicePrice ? await repo.getPlan(invoicePrice.plan_id) : null;
    await issueInvoice(repo, {
      transaction: settled,
      account,
      user,
      tax,
      rule,
      now,
      discount: num(payload.coupon?.discount_minor),
      couponCode: String(payload.coupon?.code ?? ""),
      planName: invoicePlan?.name ?? "",
    });
  }
  return { applied: "succeeded", subscription_id: subscription?.id ?? "" };
}

/* ============================ REPOSITORY (Base44) ======================== */

export function createBillingRepository(base44) {
  const db = base44.asServiceRole.entities;
  const plans = db.Plan;
  const prices = db.PlanPrice;
  const taxRules = db.TaxRule;
  const subscriptions = db.Subscription;
  const events = db.SubscriptionEvent;
  const methods = db.PaymentMethod;
  const transactions = db.Transaction;
  const invoices = db.Invoice;
  const refunds = db.Refund;
  const accounts = db.Account;
  const users = db.User;
  const markets = db.Market;
  const billingEntities = db.BillingEntity;
  const settings = db.SystemSetting;
  const auditLog = db.AuditLog;
  const integrationEvents = db.IntegrationEvent;

  const repo = {
    /* plans & prices */
    listPlans: () => plans.list("sort_order", 200),
    getPlan: (id) => plans.get(id).catch(() => null),
    findPlanByCode: (code) =>
      plans.filter({ code }, "-created_date", 1).then((rows) => rows[0] ?? null),
    createPlan: (data) => plans.create(data),
    updatePlan: (id, data) => plans.update(id, data),
    listPrices: () => prices.list("amount_minor", 500),
    getPlanPrice: (id) => prices.get(id).catch(() => null),
    createPrice: (data) => prices.create(data),
    updatePrice: (id, data) => prices.update(id, data),
    findPrice: (plan_id, market_code, period) =>
      prices
        .filter({ plan_id, market_code, period }, "-created_date", 5)
        .then((rows) => rows.find((row) => row.is_active !== false) ?? rows[0] ?? null),
    listTaxRules: () => taxRules.list("rate_bps", 200),
    listTaxRulesByEntity: (billing_entity_id) =>
      taxRules.filter({ billing_entity_id }, "-created_date", 100),
    getTaxRule: (id) => taxRules.get(id).catch(() => null),
    createTaxRule: (data) => taxRules.create(data),
    updateTaxRule: (id, data) => taxRules.update(id, data),

    /* subscriptions */
    listSubscriptions: () => subscriptions.list("-created_date", 500),
    listSubscriptionsByAccount: (account_id) =>
      subscriptions.filter({ account_id }, "-created_date", 20),
    getSubscription: (id) => subscriptions.get(id).catch(() => null),
    createSubscription: (data) => subscriptions.create(data),
    updateSubscription: (id, data) => subscriptions.update(id, data),
    listEvents: (subscription_id) =>
      events.filter({ subscription_id }, "-created_date", 200),
    createSubscriptionEvent: (data) => events.create(data),

    /* payment methods */
    findPaymentMethod: (account_id) =>
      methods.filter({ account_id }, "-created_date", 5).then((rows) => rows[0] ?? null),
    createPaymentMethod: (data) => methods.create(data),
    updatePaymentMethod: (id, data) => methods.update(id, data),

    /* transactions, invoices, refunds */
    listTransactions: () => transactions.list("-created_date", 500),
    listTransactionsByAccount: (account_id) =>
      transactions.filter({ account_id }, "-created_date", 200),
    getTransaction: (id) => transactions.get(id).catch(() => null),
    createTransaction: (data) => transactions.create(data),
    updateTransaction: (id, data) => transactions.update(id, data),
    listInvoices: () => invoices.list("-created_date", 500),
    listInvoicesByAccount: (account_id, ids) =>
      ids.length ? invoices.filter({ transaction_id: { $in: ids } }, "-created_date", 200) : [],
    getInvoice: (id) => invoices.get(id).catch(() => null),
    createInvoice: (data) => invoices.create(data),
    listRefunds: () => refunds.list("-created_date", 300),
    getRefund: (id) => refunds.get(id).catch(() => null),
    createRefund: (data) => refunds.create(data),
    updateRefund: (id, data) => refunds.update(id, data),
    listRedemptionsBySubscription: (subscription_id) =>
      db.CouponRedemption.filter({ subscription_id }, "-redeemed_at", 50),
    getCoupon: (id) => (id ? db.Coupon.get(id).catch(() => null) : null),
    createRedemption: (data) => db.CouponRedemption.create(data),
    updateRedemption: (id, data) => db.CouponRedemption.update(id, data),

    /* accounts, users, billing companies, markets */
    getAccount: (id) => accounts.get(id).catch(() => null),
    listAccounts: () => accounts.list("-created_date", 500),
    findAccountByOwner: (owner_user_id) =>
      accounts.filter({ owner_user_id }, "-created_date", 1).then((rows) => rows[0] ?? null),
    getUser: (id) => users.get(id).catch(() => null),
    listUsers: () => users.list("-created_date", 500),
    findUserByEmail: (email) =>
      users.filter({ email: String(email).toLowerCase() }, "-created_date", 1).then((rows) => rows[0] ?? null),
    getBilling: (id) => (id ? billingEntities.get(id).catch(() => null) : null),
    updateBilling: (id, data) => billingEntities.update(id, data),
    listBillingEntities: () => billingEntities.list("legal_name", 100),
    getMarket: (code) => markets.filter({ code }, "-created_date", 1).then((rows) => rows[0] ?? null),
    listMarkets: () => markets.list("sort_order", 200),

    /* settings & audit */
    async billingSettings() {
      const rows = await settings.filter(
        { key: { $in: Object.values(BILLING_SETTING_KEYS) } },
        "-created_date",
        50,
      );
      return readBillingSettings(rows);
    },
    getSetting: (key) =>
      settings.filter({ key }, "-created_date", 1).then((rows) => rows[0] ?? null),
    createAudit: (entry) => auditLog.create(entry),
    /** The names of the staff roles this user holds (for the refund approval rule). */
    async userRoleNames(userId) {
      const assignments = await db.StaffRoleAssignment.filter({ user_id: userId }, "-created_date", 100);
      const ids = assignments.map((row) => row.staff_role_id).filter(Boolean);
      if (!ids.length) return [];
      const roles = await db.StaffRole.filter({ id: { $in: ids } }, "-created_date", 100);
      return roles.map((row) => String(row.name ?? ""));
    },

    /* integration event pipeline (P03) */
    create: (data) => integrationEvents.create(data),
    update: (id, data) => integrationEvents.update(id, data),
    findByExternalId: (provider, external_id) =>
      integrationEvents
        .filter({ provider, external_id }, "-created_date", 1)
        .then((rows) => rows[0] ?? null),

    /** The entitlement a subscriber (or staff preview) is given. */
    async entitlementFor(account_id, { fallbackTier = 0 } = {}) {
      const { subscription, plan } = await activeSubscription(repo, account_id);
      const entitlement = resolveEntitlement(subscription, plan);
      if (!entitlement.is_entitled && fallbackTier > 0) {
        return { ...entitlement, is_entitled: true, tier_rank: fallbackTier };
      }
      return entitlement;
    },

    async getPlanTierForAccount(account_id) {
      const { subscription, plan } = await activeSubscription(repo, account_id);
      return resolveEntitlement(subscription, plan).tier_rank;
    },
  };

  repo.applyPaymentEvent = (record, atIso) => applyPaymentEvent(repo, record, atIso);
  return repo;
}

export default createBillingRepository;