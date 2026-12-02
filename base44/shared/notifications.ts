/**
 * Notifications — templates, preferences, delivery and broadcast audiences.
 *
 * Portable business rules with a Base44 repository adapter at the bottom. Every
 * email is recorded as an OutboundMessage with is_simulated = true: no real
 * provider is connected. `sendEmail()` below is the single seam a real provider
 * (SES, SendGrid, Postmark) plugs into.
 */
import { secrets } from "base44:runtime";
import { validation } from "./authz.ts";
import { num, nowIso } from "./billing.ts";

/** Every placeholder a template may use. Anything else blocks saving. */
export const PLACEHOLDERS = Object.freeze([
  "customer_name",
  "plan_name",
  "amount",
  "period_end",
  "title_name",
  "ticket_number",
  "action_url",
  "brand_name",
  "support_url",
]);

export const TEMPLATE_KEYS = Object.freeze([
  "account.welcome",
  "subscription.trial_started",
  "subscription.trial_ending",
  "subscription.payment_succeeded",
  "subscription.payment_failed",
  "subscription.renewal_reminder",
  "subscription.cancelled",
  "subscription.expired",
  "subscription.plan_changed",
  "account.suspended",
  "account.reactivated",
  "security.new_device_signin",
  "support.ticket_received",
  "support.ticket_reply",
  "content.reminder_released",
  "content.request_added",
]);

const PLACEHOLDER_RE = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

export function placeholdersIn(text) {
  const found = new Set();
  for (const match of String(text ?? "").matchAll(PLACEHOLDER_RE)) found.add(match[1]);
  return [...found];
}

/** Placeholders used by a template that the renderer does not know. */
export function unknownPlaceholders(input) {
  const text = [input?.email_subject, input?.email_body, input?.inapp_title, input?.inapp_body]
    .filter(Boolean)
    .join("\n");
  return placeholdersIn(text).filter((key) => !PLACEHOLDERS.includes(key));
}

/** Validated { key, name, channels, copy } for a template save. */
export function normalizeTemplateInput(input) {
  const key = String(input?.key ?? "").trim().toLowerCase();
  if (!/^[a-z0-9_.]{3,80}$/.test(key)) {
    throw validation("A template key like subscription.payment_failed is required.");
  }
  const name = String(input?.name ?? "").trim();
  if (!name) throw validation("Give the template a name.");
  const unknown = unknownPlaceholders(input);
  if (unknown.length) {
    throw validation(
      `Unknown placeholder {{${unknown[0]}}}. Allowed: ${PLACEHOLDERS.map((item) => `{{${item}}}`).join(", ")}.`,
    );
  }
  const channelEmail = input?.channel_email === true;
  const channelInapp = input?.channel_inapp === true;
  if (!channelEmail && !channelInapp) throw validation("Choose at least one channel.");
  const emailSubject = String(input?.email_subject ?? "").trim().slice(0, 200);
  if (channelEmail && !emailSubject) throw validation("An email template needs a subject.");
  const inappTitle = String(input?.inapp_title ?? "").trim().slice(0, 160);
  if (channelInapp && !inappTitle) throw validation("An in-app message needs a title.");
  return {
    key,
    name: name.slice(0, 120),
    channel_email: channelEmail,
    channel_inapp: channelInapp,
    email_subject: emailSubject,
    email_body: String(input?.email_body ?? ""),
    inapp_title: inappTitle,
    inapp_body: String(input?.inapp_body ?? "").slice(0, 500),
    deep_link: String(input?.deep_link ?? "").slice(0, 300),
    is_transactional: input?.is_transactional !== false,
    is_active: input?.is_active !== false,
    language: String(input?.language ?? "en").slice(0, 10),
  };
}

export function renderTemplate(text, data = {}) {
  return String(text ?? "").replace(PLACEHOLDER_RE, (_, key) =>
    data[key] === undefined || data[key] === null ? "" : String(data[key]),
  );
}

/** Minor units to a display amount, in the record's own currency. */
export function formatAmount(amountMinor, currency = "USD") {
  const value = num(amountMinor, 0) / 100;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: String(currency || "USD").toUpperCase(),
      maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
    }).format(value);
  } catch {
    return String(value);
  }
}

/* ------------------------------ preferences ------------------------------ */

/** Templates that follow the new-releases toggle rather than marketing. */
export const PREFERENCE_BY_TEMPLATE = Object.freeze({
  "content.reminder_released": "new_releases",
  "content.request_added": "new_releases",
});

/** The preference a template obeys, or null when it is always sent. */
export function preferenceFieldFor(template) {
  if (!template || template.is_transactional !== false) return null;
  return PREFERENCE_BY_TEMPLATE[template.key] ?? "marketing";
}

export function allowsPreference(preference, field) {
  if (!field) return true;
  if (field === "marketing") return preference?.marketing === true;
  if (field === "new_releases") return preference?.new_releases !== false;
  if (field === "product_updates") return preference?.product_updates !== false;
  return true;
}

/* --------------------------- unsubscribe tokens -------------------------- */

function base64Url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text) {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

function tokenSecret() {
  // The simulator secret already signs our links. Handover: replace with a
  // dedicated EMAIL_UNSUBSCRIBE_SECRET when a real provider is connected.
  return secrets.get("SIMULATOR_SIGNING_SECRET") ?? "development-signing-secret";
}

async function sign(value) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(tokenSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return base64Url(new Uint8Array(signature));
}

/** A signed, sign-in-free unsubscribe token for one account. */
export async function signAccountToken(accountId) {
  const value = String(accountId ?? "");
  if (!value) return "";
  return `${base64Url(new TextEncoder().encode(value))}.${await sign(value)}`;
}

/** The account id inside a valid token, or "". */
export async function verifyAccountToken(token) {
  const [payload, signature] = String(token ?? "").split(".");
  if (!payload || !signature) return "";
  try {
    const accountId = new TextDecoder().decode(fromBase64Url(payload));
    return (await sign(accountId)) === signature ? accountId : "";
  } catch {
    return "";
  }
}

/* ------------------------------- delivery -------------------------------- */

export const EMAIL_PROVIDER = "simulated_mailbox";

/** Languages written right to left; their emails are wrapped in dir="rtl". */
export const RTL_LANGUAGES = Object.freeze(["ar", "he", "ur", "fa"]);

export function isRtl(language) {
  return RTL_LANGUAGES.includes(String(language || "").slice(0, 2).toLowerCase());
}

/**
 * The one email seam. It records the message in the simulated mailbox; a real
 * provider is wired here and nowhere else.
 */
export async function sendEmail(message) {
  return { status: "simulated", provider: EMAIL_PROVIDER, provider_message_id: `sim_${Date.now()}`, message };
}

function notificationTypeFor(key) {
  if (key.startsWith("content.")) return "release";
  if (key.startsWith("support.")) return "system";
  if (key.startsWith("security.")) return "account";
  if (key.startsWith("subscription.") || key.startsWith("account.")) return "account";
  return "system";
}

/**
 * Deliver one template to one account.
 *
 * Idempotent: the same template + reference id (invoice, ticket message, …)
 * never creates a second in-app notification or a second email.
 */
export async function deliver(repo, { account, user, template, data = {}, referenceId = "", inapp = true, email = true }) {
  if (!account) return { skipped: "no_account", inapp: false, email: false };
  if (!template || template.is_active === false) return { skipped: "inactive", inapp: false, email: false };
  const preference = await repo.getPreference(account.id);
  const field = preferenceFieldFor(template);
  if (!allowsPreference(preference, field)) return { skipped: "preference", inapp: false, email: false };

  const reference = referenceId ? `${template.key}:${referenceId}` : "";
  const link = renderTemplate(template.deep_link ?? "", data);
  const result = { skipped: "", inapp: false, email: false };

  if (template.channel_inapp && inapp) {
    const already = reference ? await repo.findNotificationByReference(account.owner_user_id, reference) : null;
    if (!already) {
      await repo.createNotification({
        user_id: account.owner_user_id,
        notification_type: notificationTypeFor(template.key),
        template_key: template.key,
        title: renderTemplate(template.inapp_title, data).slice(0, 160),
        body: renderTemplate(template.inapp_body, data).slice(0, 500),
        link,
        campaign_id: reference,
      });
      result.inapp = true;
    }
  }

  if (template.channel_email && email && user?.email) {
    const already = reference ? await repo.findOutboundByReference(reference) : null;
    if (!already) {
      const unsubscribeUrl = template.is_transactional === false
        ? `${await repo.getPublicUrl()}/unsubscribe?token=${await signAccountToken(account.id)}`
        : "";
      const language = template.language || "en";
      const rtl = isRtl(language);
      const body = renderTemplate(template.email_body, data);
      const footer = unsubscribeUrl
        ? `<p style="margin-top:24px;font-size:12px;color:#6b7280"><a href="${unsubscribeUrl}" style="color:#6b7280">Unsubscribe</a></p>`
        : "";
      // The message follows its language's direction, so an Arabic email reads right to left.
      const html = `<div${rtl ? ' dir="rtl"' : ""}${rtl ? ' style="text-align:right"' : ""}>${body}${footer}</div>`;
      const delivery = await sendEmail({ to: user.email, subject: renderTemplate(template.email_subject, data), html });
      await repo.createOutbound({
        channel: "email",
        recipient: user.email,
        template_code: template.key,
        payload: {
          subject: renderTemplate(template.email_subject, data),
          body: html,
          reference_id: reference,
          account_id: account.id,
          unsubscribe_url: unsubscribeUrl,
        },
        status: delivery.status,
        provider: delivery.provider,
        provider_message_id: delivery.provider_message_id,
        is_simulated: true,
        account_id: account.id,
        reference_id: reference,
        broadcast_id: data.broadcast_id ?? "",
      });
      result.email = true;
    }
  }

  return result;
}

/** Data every template can rely on, filled from settings. */
export async function templateData(repo, accountId, data = {}) {
  const account = accountId ? await repo.getAccount(accountId) : null;
  const user = account?.owner_user_id ? await repo.getUser(account.owner_user_id) : null;
  return {
    customer_name: user?.full_name || user?.email || "",
    brand_name: (await repo.getSetting("brand.name")) ?? "",
    support_url: `${await repo.getPublicUrl()}/help/contact`,
    ...data,
  };
}

/** notify(account, templateKey, data, referenceId) — the one entry point. */
export async function notifyAccount(base44, accountId, templateKey, data = {}, referenceId = "") {
  const repo = createNotificationRepository(base44);
  const language = await repo.getProfileLanguage(accountId).catch(() => "en");
  const template = await repo.getTemplateByKey(templateKey, language);
  if (!template) return { skipped: "missing_template", inapp: false, email: false };
  const account = await repo.getAccount(accountId);
  if (!account) return { skipped: "no_account", inapp: false, email: false };
  const user = account.owner_user_id ? await repo.getUser(account.owner_user_id) : null;
  const enriched = await templateData(repo, account.id, data);
  return deliver(repo, { account, user, template, data: enriched, referenceId });
}

/* ---------------------------- broadcast audience -------------------------- */

export const SUBSCRIPTION_STATUSES_FOR_AUDIENCE = Object.freeze([
  "trialing",
  "active",
  "past_due",
  "grace",
  "cancelled",
  "expired",
]);

/**
 * Everyone a broadcast reaches. Suspended accounts are always excluded; a
 * promotional broadcast also excludes anyone without marketing consent.
 */
export function resolveAudience(state, audience = {}, { promotional = false } = {}) {
  const markets = (audience.markets ?? []).map((item) => String(item).toUpperCase());
  const countries = (audience.countries ?? []).map((item) => String(item).toUpperCase());
  const planIds = audience.plan_ids ?? [];
  const statuses = audience.subscription_statuses ?? [];
  const languages = audience.languages ?? [];

  const { accounts, users, subscriptions, prices, plans = [], profiles, preferences } = state;
  const userById = new Map(users.map((row) => [row.id, row]));
  const priceById = new Map(prices.map((row) => [row.id, row]));
  const planById = new Map(plans.map((row) => [row.id, row]));
  const latestSub = new Map();
  for (const sub of [...subscriptions].sort((a, b) => String(b.created_date).localeCompare(String(a.created_date)))) {
    if (!latestSub.has(sub.account_id)) latestSub.set(sub.account_id, sub);
  }
  const prefByAccount = new Map(preferences.map((row) => [row.account_id, row]));
  const profileByAccount = new Map();
  for (const profile of profiles) {
    if (!profileByAccount.has(profile.account_id)) profileByAccount.set(profile.account_id, profile);
  }

  const recipients = [];
  let excludedNoConsent = 0;
  for (const account of accounts) {
    if ((account.status ?? "active") !== "active") continue;
    if (markets.length && !markets.includes(String(account.market_code ?? "").toUpperCase())) continue;
    if (countries.length && !countries.includes(String(account.country ?? "").toUpperCase())) continue;
    const sub = latestSub.get(account.id) ?? null;
    const price = sub ? priceById.get(sub.plan_price_id) : null;
    if (statuses.length && !statuses.includes(sub?.status ?? "")) continue;
    if (planIds.length && !(price && planIds.includes(price.plan_id))) continue;
    if (languages.length) {
      const language = profileByAccount.get(account.id)?.ui_language ?? "en";
      if (!languages.includes(language)) continue;
    }
    const user = userById.get(account.owner_user_id) ?? null;
    if (!user?.email) continue;
    if (promotional) {
      const preference = prefByAccount.get(account.id);
      if (preference?.marketing !== true) {
        excludedNoConsent += 1;
        continue;
      }
    }
    recipients.push({
      account_id: account.id,
      user_id: user.id,
      email: user.email,
      name: user.full_name || user.email,
      market_code: account.market_code ?? "",
      country: account.country ?? "",
      plan_name: price?.plan_id ? planById.get(price.plan_id)?.name ?? "" : "",
      subscription_status: sub?.status ?? "",
    });
  }
  return { recipients, excludedNoConsent };
}

/**
 * Send one broadcast to its resolved audience in batches of 200.
 *
 * Every recipient message carries a reference id, so re-running a send — by
 * hand or from the daily job — never duplicates a message.
 */
export async function deliverBroadcast(repo, broadcast, state, { batchSize = 200 } = {}) {
  const { recipients, excludedNoConsent } = resolveAudience(state, broadcast.audience ?? {}, {
    promotional: broadcast.is_promotional === true,
  });
  let sent = 0;
  let failed = 0;
  const publicUrl = await repo.getPublicUrl();
  const brandName = (await repo.getSetting("brand.name")) ?? "";

  for (let start = 0; start < recipients.length; start += batchSize) {
    const chunk = recipients.slice(start, start + batchSize);
    for (const recipient of chunk) {
      const reference = `broadcast:${broadcast.id}:${recipient.account_id}`;
      try {
        const data = {
          customer_name: recipient.name,
          plan_name: recipient.plan_name,
          brand_name: brandName,
          support_url: `${publicUrl}/help/contact`,
        };
        if (broadcast.channel_inapp) {
          const existing = await repo.findNotificationByReference(recipient.user_id, reference);
          if (!existing) {
            await repo.createNotification({
              user_id: recipient.user_id,
              notification_type: "system",
              template_key: "broadcast.announcement",
              title: renderTemplate(broadcast.subject || broadcast.name, data).slice(0, 160),
              body: renderTemplate(broadcast.body, data).slice(0, 500),
              link: "",
              campaign_id: reference,
            });
          }
        }
        if (broadcast.channel_email) {
          const existing = await repo.findOutboundByReference(reference);
          if (!existing) {
            const unsubscribeUrl = broadcast.is_promotional
              ? `${publicUrl}/unsubscribe?token=${await signAccountToken(recipient.account_id)}`
              : "";
            const html = `${renderTemplate(broadcast.body, data)}${
              unsubscribeUrl ? `<p style="margin-top:24px;font-size:12px"><a href="${unsubscribeUrl}">Unsubscribe</a></p>` : ""
            }`;
            await repo.createOutbound({
              channel: "email",
              recipient: recipient.email,
              template_code: "broadcast",
              payload: {
                subject: renderTemplate(broadcast.subject || broadcast.name, data),
                body: html,
                reference_id: reference,
                account_id: recipient.account_id,
                unsubscribe_url: unsubscribeUrl,
              },
              status: "simulated",
              provider: EMAIL_PROVIDER,
              is_simulated: true,
              account_id: recipient.account_id,
              reference_id: reference,
              broadcast_id: broadcast.id,
            });
          }
        }
        sent += 1;
      } catch {
        failed += 1;
      }
    }
  }
  return { recipients: recipients.length, sent, failed, excludedNoConsent };
}

/* ============================== REPOSITORY (Base44) ===================== */

export function createNotificationRepository(base44) {
  const db = base44.asServiceRole.entities;
  return {
    async getSetting(key) {
      const rows = await db.SystemSetting.filter({ key }, "-created_date", 1);
      const value = rows[0]?.value;
      return value === undefined || value === "" ? null : value;
    },
    async getPublicUrl() {
      const url = (await this.getSetting("app.public_url")) ?? "";
      return String(url).replace(/\/+$/, "");
    },
    /** The template in the reader's language, else English, else whatever exists. */
    getTemplateByKey: async (key, language = "en") => {
      const rows = await db.NotificationTemplate.filter({ key }, "-created_date", 50);
      const pick = (code) => rows.find((row) => (row.language || "en") === code) ?? null;
      return pick(language) ?? pick("en") ?? rows[0] ?? null;
    },
    getProfileLanguage: async (accountId) => {
      if (!accountId) return "en";
      const rows = await db.Profile.filter({ account_id: accountId }, "-created_date", 20);
      const live = rows.filter((row) => !row.is_archived);
      const profile = live.find((row) => row.is_primary) ?? live[0];
      return profile?.ui_language || "en";
    },
    getTemplateById: (id) => (id ? db.NotificationTemplate.get(id).catch(() => null) : null),
    listTemplates: () => db.NotificationTemplate.list("name", 200),
    updateTemplate: (id, data) => db.NotificationTemplate.update(id, data),
    createTemplate: (data) => db.NotificationTemplate.create(data),
    getAccount: (id) => (id ? db.Account.get(id).catch(() => null) : null),
    getUser: (id) => (id ? db.User.get(id).catch(() => null) : null),
    getPreference: async (accountId) =>
      (await db.NotificationPreference.filter({ account_id: accountId }, "-created_date", 1))[0] ?? null,
    createPreference: (data) => db.NotificationPreference.create(data),
    updatePreference: (id, data) => db.NotificationPreference.update(id, data),
    createConsent: (data) => db.ConsentRecord.create(data),
    listOutboundByBroadcast: (broadcastId) =>
      db.OutboundMessage.filter({ broadcast_id: broadcastId }, "-created_date", 200),
    findNotificationByReference: async (userId, reference) =>
      (await db.Notification.filter({ user_id: userId, campaign_id: reference }, "-created_date", 1))[0] ?? null,
    createNotification: (data) => db.Notification.create(data),
    findOutboundByReference: async (reference) =>
      (await db.OutboundMessage.filter({ reference_id: reference }, "-created_date", 1))[0] ?? null,
    createOutbound: (data) => db.OutboundMessage.create(data),
    listAccounts: () => db.Account.list("-created_date", 500),
    listUsers: () => db.User.list("-created_date", 500),
    listSubscriptions: () => db.Subscription.list("-created_date", 500),
    listPrices: () => db.PlanPrice.list("amount_minor", 500),
    listPlans: () => db.Plan.list("sort_order", 100),
    listProfiles: () => db.Profile.list("-created_date", 1000),
    listPreferences: () => db.NotificationPreference.list("-created_date", 1000),
    createAudit: (entry) => db.AuditLog.create(entry),
  };
}