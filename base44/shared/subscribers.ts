/**
 * Subscriber management — portable.
 *
 * Masking, row building and the repository the admin subscriber functions share.
 * Personal data is masked unless the caller may edit subscribers; one record can
 * be revealed with a recorded reason (see subscriber_get).
 */
import { num, toMs } from "./billing.ts";

export const SUBSCRIBER_STATUSES = Object.freeze(["active", "suspended", "closed"]);

const ENTITLED = Object.freeze(["trialing", "active", "past_due", "grace"]);

/** "su***@ottsol.com" — the local part keeps two characters, the domain stays. */
export function maskEmail(email) {
  const value = String(email ?? "").trim();
  const at = value.indexOf("@");
  if (at < 1) return value ? `${value.slice(0, 2)}***` : "";
  const local = value.slice(0, at);
  const domain = value.slice(at);
  if (local.length <= 2) return `${local}***${domain}`;
  return `${local.slice(0, 2)}***${domain}`;
}

/** "•••• 4567" — only the last four digits survive. */
export function maskPhone(phone) {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (!digits) return "";
  return `•••• ${digits.slice(-4)}`;
}

export function maskName(name) {
  const parts = String(name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "";
  return parts
    .map((part) => `${part.slice(0, 2)}${"*".repeat(Math.max(0, part.length - 2))}`)
    .join(" ");
}

/** The subscription that decides the account's state in the table. */
export function primarySubscription(subscriptions) {
  const rows = [...(subscriptions ?? [])].sort(
    (left, right) => (toMs(right.created_date) || 0) - (toMs(left.created_date) || 0),
  );
  return rows.find((row) => ENTITLED.includes(row.status)) ?? rows[0] ?? null;
}

export function subscriberRow({ account, user, subscription = null, plan = null, price = null, masks = true }) {
  const status = subscription?.status ?? "none";
  return {
    id: account.id,
    account_id: account.id,
    user_id: user?.id ?? "",
    name: masks ? maskName(user?.full_name) : user?.full_name ?? "",
    email: masks ? maskEmail(user?.email) : user?.email ?? "",
    phone: masks ? maskPhone(user?.phone) : user?.phone ?? "",
    country: account.country ?? "",
    market_code: account.market_code ?? "",
    currency: account.currency ?? "",
    account_status: account.status ?? "active",
    plan_name: plan?.name ?? "",
    plan_id: plan?.id ?? "",
    subscription_status: status,
    subscription_id: subscription?.id ?? "",
    period_end: subscription?.current_period_end ?? "",
    source: subscription?.source ?? "",
    is_simulated: subscription?.is_simulated !== false,
    created_date: account.created_date ?? "",
    last_sign_in: user?.last_login ?? user?.updated_date ?? "",
    masked: Boolean(masks),
  };
}

/** Which subscribers the filters select. Everything is optional. */
export function matchesSubscriberFilters(row, filters = {}) {
  const status = String(filters.status ?? "");
  if (status && status !== "none" && row.subscription_status !== status) return false;
  if (status === "none" && row.subscription_status !== "none") return false;
  const accountStatus = String(filters.account_status ?? "");
  if (accountStatus && row.account_status !== accountStatus) return false;
  if (filters.plan_id && row.plan_id !== filters.plan_id) return false;
  if (filters.market_code && row.market_code !== filters.market_code) return false;
  if (filters.country && row.country !== String(filters.country).toUpperCase()) return false;
  const from = toMs(filters.created_from);
  const to = toMs(filters.created_to);
  const created = toMs(row.created_date);
  if (Number.isFinite(from) && Number.isFinite(created) && created < from) return false;
  if (Number.isFinite(to) && Number.isFinite(created) && created > to + 24 * 60 * 60 * 1000) return false;
  const search = String(filters.search ?? "").trim().toLowerCase();
  if (search) {
    const haystack = `${row.name} ${row.email}`.toLowerCase();
    if (!haystack.includes(search)) return false;
  }
  return true;
}

/** A CSV cell: quoted when it carries a comma, quote or newline. */
export function csvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** A whole CSV document from a header list and rows of plain values. */
export function toCsv(columns, rows) {
  const head = columns.map((column) => csvCell(column.header)).join(",");
  const body = rows.map((row) => columns.map((column) => csvCell(row[column.key])).join(","));
  return [head, ...body].join("\n");
}

export function paginateRows(rows, { page = 1, page_size = 25 } = {}) {
  const size = Math.max(1, Math.min(200, num(page_size, 25)));
  const current = Math.max(1, num(page, 1));
  const start = (current - 1) * size;
  return {
    items: rows.slice(start, start + size),
    total: rows.length,
    page: current,
    page_size: size,
  };
}

// ===== REPOSITORY (Base44) =====
export function createSubscriberRepository(base44) {
  const db = base44.asServiceRole.entities;
  return {
    listAccounts: () => db.Account.list("-created_date", 500),
    getAccount: (id) => (id ? db.Account.get(id).catch(() => null) : null),
    updateAccount: (id, data) => db.Account.update(id, data),
    listUsers: () => db.User.list("-created_date", 500),
    getUser: (id) => (id ? db.User.get(id).catch(() => null) : null),
    listSubscriptions: () => db.Subscription.list("-created_date", 500),
    listSubscriptionsByAccount: (account_id) =>
      db.Subscription.filter({ account_id }, "-created_date", 50),
    listPrices: () => db.PlanPrice.list("amount_minor", 500),
    listPlans: () => db.Plan.list("sort_order", 100),
    listMarkets: () => db.Market.list("sort_order", 100),
    listProfilesByAccount: async (account_id) =>
      (await db.Profile.filter({ account_id }, "-created_date", 50)).filter(
        (row) => !row.deleted_at && row.is_archived !== true,
      ),
    listDevicesByAccount: (account_id) => db.Device.filter({ account_id }, "device_name", 100),
    updateDevice: (id, data) => db.Device.update(id, data),
    updateSession: (id, data) => db.PlaybackSession.update(id, data),
    listSessionsByAccount: (account_id) =>
      db.PlaybackSession.filter({ account_id }, "-started_at", 200),
    listEventsBySubscription: (subscription_id) =>
      db.SubscriptionEvent.filter({ subscription_id }, "-created_date", 200),
    listTransactionsByAccount: (account_id) =>
      db.Transaction.filter({ account_id }, "-occurred_at", 200),
    listRefunds: () => db.Refund.list("-created_date", 300),
    listInvoices: () => db.Invoice.list("-created_date", 500),
    listProgressByProfile: (profile_id) => db.PlaybackProgress.filter({ profile_id }, "-last_watched_at", 50),
    listDataRequests: () => db.DataRequest.list("-created_date", 300),
    listNotesByAccount: (account_id) => db.AccountNote.filter({ account_id }, "-created_date", 100),
    createNote: (data) => db.AccountNote.create(data),
    listBillingEntities: () => db.BillingEntity.list("legal_name", 100),
    createAudit: (entry) => db.AuditLog.create(entry),
    createSubscriptionEvent: (data) => db.SubscriptionEvent.create(data),
    listTitles: () => db.Title.list("original_title", 200),
  };
}

export default createSubscriberRepository;