/**
 * Support, help centre and canned replies — portable rules plus the Base44
 * repository.
 *
 * A ticket's context is captured on the backend from the account's own records:
 * the browser never supplies it.
 */
import { validation } from "./authz.ts";
import { addDays, num, nowIso, toMs } from "./billing.ts";

export const TICKET_CATEGORIES = Object.freeze([
  "billing",
  "playback",
  "account",
  "content",
  "technical",
  "other",
]);
export const TICKET_PRIORITIES = Object.freeze(["low", "normal", "high", "urgent"]);
export const TICKET_STATUSES = Object.freeze([
  "open",
  "pending_customer",
  "pending_internal",
  "resolved",
  "closed",
]);
export const TICKET_SOURCES = Object.freeze(["help_centre", "account", "player", "public_form", "admin"]);

/** First-response targets in hours, overridable in SystemSetting. */
export const DEFAULT_SLA_HOURS = Object.freeze({ urgent: 2, high: 8, normal: 24, low: 48 });
export const SLA_SETTING_KEYS = Object.freeze({
  urgent: "support.sla.urgent_hours",
  high: "support.sla.high_hours",
  normal: "support.sla.normal_hours",
  low: "support.sla.low_hours",
});

export const REOPEN_WINDOW_DAYS = 7;
export const AUTO_CLOSE_DAYS = 7;
export const PUBLIC_HOURLY_LIMIT = 3;
export const SIGNED_IN_DAILY_LIMIT = 5;
export const MAX_ATTACHMENTS = 3;
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const ATTACHMENT_TYPES = Object.freeze(["image/jpeg", "image/png", "image/webp"]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function maskEmail(email) {
  const text = String(email ?? "");
  const at = text.indexOf("@");
  if (at < 1) return text;
  const name = text.slice(0, at);
  const domain = text.slice(at + 1);
  return `${name.slice(0, 1)}${"•".repeat(Math.max(2, Math.min(6, name.length - 1)))}@${domain}`;
}

export function ticketNumberFor(sequence) {
  return `TKT-${String(Math.max(1, num(sequence))).padStart(6, "0")}`;
}

export function nextTicketSequence(rows) {
  const numbers = (rows ?? [])
    .map((row) => String(row.ticket_number ?? ""))
    .map((value) => Number(value.replace(/\D/g, "")))
    .filter((value) => Number.isFinite(value) && value > 0);
  return (numbers.length ? Math.max(...numbers) : 0) + 1;
}

export function slaHours(settings, priority) {
  const fallback = DEFAULT_SLA_HOURS[priority] ?? DEFAULT_SLA_HOURS.normal;
  const raw = settings?.[SLA_SETTING_KEYS[priority]];
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export function slaDueAt(createdAt, priority, settings) {
  return addDays(createdAt, slaHours(settings, priority) / 24);
}

export function isOverdue(ticket, at = nowIso()) {
  if (!ticket?.sla_due_at) return false;
  if (["resolved", "closed"].includes(ticket.status)) return false;
  if (ticket.first_response_at) return false;
  return toMs(ticket.sla_due_at) < toMs(at);
}

/** Validation shared by every ticket form. */
export function normalizeTicketInput(input, { signedIn = false } = {}) {
  const subject = String(input?.subject ?? "").trim();
  const message = String(input?.message ?? "").trim();
  const category = String(input?.category ?? "other");
  const email = String(input?.contact_email ?? "").trim().toLowerCase();
  const name = String(input?.contact_name ?? "").trim();
  if (!subject) throw validation("Add a subject.");
  if (subject.length > 120) throw validation("Subjects are limited to 120 characters.");
  if (!message) throw validation("Tell us what happened.");
  if (message.length > 5000) throw validation("Messages are limited to 5000 characters.");
  if (!TICKET_CATEGORIES.includes(category)) throw validation("Choose a category.");
  if (!signedIn) {
    if (!name) throw validation("Add your name.");
    if (!EMAIL_RE.test(email)) throw validation("Enter a valid email address.");
  }
  const attachments = Array.isArray(input?.attachments)
    ? input.attachments.map((item) => String(item)).filter(Boolean)
    : [];
  if (attachments.length > MAX_ATTACHMENTS) {
    throw validation(`Attach up to ${MAX_ATTACHMENTS} images.`);
  }
  return {
    subject,
    message,
    category,
    contact_email: email,
    contact_name: name.slice(0, 160),
    attachments,
  };
}

/** Attachment checks that need the file itself (size and type). */
export function assertAttachment(file) {
  if (!file) return;
  if (!ATTACHMENT_TYPES.includes(String(file.type ?? ""))) {
    throw validation("Attach a JPG, PNG or WebP image.");
  }
  if (Number(file.size) > MAX_ATTACHMENT_BYTES) throw validation("Each image must be 5 MB or smaller.");
}

/**
 * The context panel: everything the agent needs, read from our own records.
 * Never taken from the submitted form.
 */
export function ticketContext({ account, subscription, price, plan, user, device, error, session, title }) {
  return {
    plan: plan?.name ?? "",
    plan_code: plan?.code ?? "",
    subscription_status: subscription?.status ?? "",
    period_end: subscription?.current_period_end ?? "",
    market: account?.market_code ?? "",
    country: account?.country ?? "",
    currency: account?.currency ?? "",
    device_type: device?.device_type ?? "",
    device_name: device?.device_name ?? "",
    browser: error?.browser ?? "",
    app_version: error?.player_version ?? "",
    last_error_code: error?.error_code ?? "",
    last_error_at: error?.occurred_at ?? "",
    last_error_title: title ?? "",
    last_session_at: session?.started_at ?? "",
    account_created_at: account?.created_date ?? "",
    customer_name: user?.full_name ?? "",
  };
}

/** A customer reply on a resolved ticket inside 7 days reopens it. */
export function shouldReopen(ticket, at = nowIso()) {
  if (ticket?.status !== "resolved") return false;
  const closedAt = ticket.resolved_at ?? ticket.last_staff_reply_at ?? "";
  if (!closedAt) return false;
  return toMs(at) - toMs(closedAt) <= REOPEN_WINDOW_DAYS * 24 * 60 * 60 * 1000;
}

/** True while the account may still open new tickets today. */
export function withinDailyLimit(tickets, accountId, at = nowIso()) {
  const since = toMs(at) - 24 * 60 * 60 * 1000;
  const count = (tickets ?? []).filter(
    (row) => row.account_id === accountId && toMs(row.created_date) >= since,
  ).length;
  return count < SIGNED_IN_DAILY_LIMIT;
}

/** The automatic context block, read from the account's own records. */
export async function buildTicketContext(repo, account) {
  const [subscriptions, prices, plans, devices, profiles] = await Promise.all([
    repo.listSubscriptionsByAccount(account.id),
    repo.listPrices(),
    repo.listPlans(),
    repo.listDevicesByAccount(account.id),
    repo.listProfilesByAccount(account.id),
  ]);
  const subscription = subscriptions[0] ?? null;
  const price = subscription ? prices.find((row) => row.id === subscription.plan_price_id) ?? null : null;
  const plan = price ? plans.find((row) => row.id === price.plan_id) ?? null : null;
  const device = devices.find((row) => row.status !== "revoked") ?? devices[0] ?? null;
  const profile = profiles.find((row) => row.is_primary) ?? profiles[0] ?? null;
  const [sessions, errors] = profile
    ? await Promise.all([repo.listSessionsByProfile(profile.id), repo.listErrorsByProfile(profile.id)])
    : [[], []];
  const session = sessions[0] ?? null;
  const error = errors[0] ?? null;
  const title = session?.title_id ? await repo.getTitle(session.title_id) : null;
  return ticketContext({
    account,
    subscription,
    price,
    plan,
    user: await repo.getUser(account.owner_user_id),
    device,
    error,
    session,
    title: title?.original_title ?? "",
  });
}

/** Creates the ticket and its first message — shared by both contact forms. */
export async function createTicketAndMessage(repo, { account, user, input, source, ipHash = "", requesterUserId = "" }) {
  const sequence = nextTicketSequence(await repo.listTickets());
  const createdAt = nowIso();
  const context = account ? await buildTicketContext(repo, account) : {};
  const ticket = await repo.createTicket({
    ticket_number: ticketNumberFor(sequence),
    account_id: account?.id ?? "",
    contact_email: account ? (user?.email ?? input.contact_email) : input.contact_email,
    contact_name: account ? (user?.full_name || input.contact_name) : input.contact_name,
    category: input.category,
    subject: input.subject,
    status: "open",
    priority: "normal",
    source,
    context,
    sla_due_at: slaDueAt(createdAt, "normal", await repo.listSettings()),
    request_ip_hash: ipHash,
    requester_user_id: requesterUserId,
  });
  const message = await repo.createTicketMessage({
    ticket_id: ticket.id,
    author_type: "customer",
    author_user_id: user?.id ?? "",
    author_name: ticket.contact_name,
    body: input.message,
    is_internal_note: false,
    attachments: input.attachments,
  });
  return { ticket, message };
}

/** Placeholders a canned reply understands. */
export function renderCanned(body, data = {}) {
  return String(body ?? "").replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) =>
    data[key] === undefined || data[key] === null ? "" : String(data[key]),
  );
}

export function cannedPlaceholdersUsed(body) {
  const found = new Set();
  for (const match of String(body ?? "").matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g)) found.add(match[1]);
  return [...found];
}

/* ------------------------------- help centre ----------------------------- */

export const HELP_ARTICLE_STATUSES = Object.freeze(["draft", "published", "archived"]);

export function slugify(text) {
  return String(text ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 120);
}

/** Only published articles are ever visible to a visitor. */
export function isPublished(article) {
  return article?.status === "published";
}

/** The one article shape every help screen renders. */
export function articleView(article) {
  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    summary: article.summary ?? "",
    body: article.body ?? "",
    category_id: article.category_id,
    keywords: article.keywords ?? [],
    helpful_yes: article.helpful_yes ?? 0,
    helpful_no: article.helpful_no ?? 0,
    sort_order: article.sort_order ?? 0,
    status: article.status,
    published_at: article.published_at ?? "",
    updated_at: article.updated_date ?? "",
  };
}

/** How well an article matches a query — 0 means no match. */
export function articleScore(article, query) {
  const needle = String(query ?? "").trim().toLowerCase();
  if (!needle) return 1;
  const terms = needle.split(/\s+/).filter(Boolean);
  const title = String(article.title ?? "").toLowerCase();
  const summary = String(article.summary ?? "").toLowerCase();
  const body = String(article.body ?? "").toLowerCase();
  const keywords = (article.keywords ?? []).map((item) => String(item).toLowerCase());
  let score = 0;
  for (const term of terms) {
    if (title.includes(term)) score += 5;
    if (keywords.some((item) => item.includes(term))) score += 3;
    if (summary.includes(term)) score += 2;
    if (body.includes(term)) score += 1;
  }
  return score;
}

export function searchArticles(articles, query, limit = 20) {
  return (articles ?? [])
    .filter(isPublished)
    .map((article) => ({ article, score: articleScore(article, query) }))
    .filter((row) => row.score > 0)
    .sort((left, right) => right.score - left.score || String(left.article.title).localeCompare(String(right.article.title)))
    .slice(0, limit)
    .map((row) => row.article);
}

export function popularArticles(articles, limit = 6) {
  return (articles ?? [])
    .filter(isPublished)
    .sort((left, right) => num(right.helpful_yes) - num(left.helpful_yes))
    .slice(0, limit);
}

/* ============================== REPOSITORY (Base44) ===================== */

export function createSupportRepository(base44) {
  const db = base44.asServiceRole.entities;
  return {
    /* settings + audit */
    async listSettings() {
      const rows = await db.SystemSetting.list("key", 500);
      return Object.fromEntries(rows.map((row) => [row.key, row.value]));
    },
    async getSetting(key) {
      const rows = await db.SystemSetting.filter({ key }, "-created_date", 1);
      return rows[0]?.value ?? null;
    },
    createAudit: (entry) => db.AuditLog.create(entry),

    /* accounts */
    getAccount: (id) => (id ? db.Account.get(id).catch(() => null) : null),
    findAccountByOwner: async (userId) =>
      (await db.Account.filter({ owner_user_id: userId }, "-created_date", 1))[0] ?? null,
    listAccounts: () => db.Account.list("-created_date", 500),
    getUser: (id) => (id ? db.User.get(id).catch(() => null) : null),
    getUserByEmail: async (email) =>
      (await db.User.filter({ email: String(email).toLowerCase() }, "-created_date", 1))[0] ?? null,

    /* subscriptions */
    listSubscriptionsByAccount: (accountId) =>
      db.Subscription.filter({ account_id: accountId }, "-created_date", 20),
    listPrices: () => db.PlanPrice.list("amount_minor", 500),
    listPlans: () => db.Plan.list("sort_order", 100),
    listMarkets: () => db.Market.list("sort_order", 100),

    /* devices, profiles, playback */
    listDevicesByAccount: (accountId) => db.Device.filter({ account_id: accountId }, "-last_seen_at", 20),
    listProfilesByAccount: (accountId) => db.Profile.filter({ account_id: accountId }, "-created_date", 20),
    listSessionsByProfile: (profileId) => db.PlaybackSession.filter({ profile_id: profileId }, "-started_at", 5),
    listErrorsByProfile: (profileId) => db.PlaybackErrorLog.filter({ profile_id: profileId }, "-occurred_at", 5),
    getTitle: (id) => (id ? db.Title.get(id).catch(() => null) : null),

    /* tickets */
    listTickets: () => db.SupportTicket.list("-created_date", 500),
    getTicket: (id) => (id ? db.SupportTicket.get(id).catch(() => null) : null),
    findTicketByNumber: async (number) =>
      (await db.SupportTicket.filter({ ticket_number: number }, "-created_date", 1))[0] ?? null,
    createTicket: (data) => db.SupportTicket.create(data),
    updateTicket: (id, data) => db.SupportTicket.update(id, data),
    listTicketsByAccount: (accountId) => db.SupportTicket.filter({ account_id: accountId }, "-created_date", 200),
    listTicketsByEmail: (email) => db.SupportTicket.filter({ contact_email: email }, "-created_date", 200),
    listTicketMessages: (ticketId) => db.TicketMessage.filter({ ticket_id: ticketId }, "created_date", 200),
    createTicketMessage: (data) => db.TicketMessage.create(data),

    /* canned replies */
    listCanned: () => db.CannedReply.list("title", 200),
    getCanned: (id) => (id ? db.CannedReply.get(id).catch(() => null) : null),
    createCanned: (data) => db.CannedReply.create(data),
    updateCanned: (id, data) => db.CannedReply.update(id, data),

    /* help centre */
    listCategories: () => db.HelpCategory.list("sort_order", 100),
    createCategory: (data) => db.HelpCategory.create(data),
    updateCategory: (id, data) => db.HelpCategory.update(id, data),
    getCategory: (id) => (id ? db.HelpCategory.get(id).catch(() => null) : null),
    findCategoryBySlug: async (slug) =>
      (await db.HelpCategory.filter({ slug }, "-created_date", 1))[0] ?? null,
    listArticles: () => db.HelpArticle.list("sort_order", 500),
    getArticle: (id) => (id ? db.HelpArticle.get(id).catch(() => null) : null),
    findArticleBySlug: async (slug) =>
      (await db.HelpArticle.filter({ slug }, "-created_date", 1))[0] ?? null,
    listArticlesByCategory: (categoryId) => db.HelpArticle.filter({ category_id: categoryId }, "sort_order", 200),
    createArticle: (data) => db.HelpArticle.create(data),
    updateArticle: (id, data) => db.HelpArticle.update(id, data),
  };
}

export default createSupportRepository;