/**
 * Enumeration values used across the app. Every enum value is lowercase
 * snake_case (country codes excepted) and lives here — never inline in a
 * component, service or schema.
 */

export const DIRECTIONS = {
  ltr: "ltr",
  rtl: "rtl",
};

export const APP_LANGUAGES = ["en"];

/** Visual variants for the shared state components. */
export const STATE_KINDS = {
  neutral: "neutral",
  success: "success",
  warning: "warning",
  danger: "danger",
  info: "info",
};

/** Maturity ratings shown on cards and detail pages. */
export const MATURITY_RATINGS = {
  u: "u",
  seven_plus: "seven_plus",
  thirteen_plus: "thirteen_plus",
  sixteen_plus: "sixteen_plus",
  eighteen_plus: "eighteen_plus",
};

export const MATURITY_LABELS = {
  u: "U",
  seven_plus: "7+",
  thirteen_plus: "13+",
  sixteen_plus: "16+",
  eighteen_plus: "18+",
};

/* ---------------------------------------------------------------------------
 * Platform lists (P02). Frozen arrays — test membership with `.includes()`.
 * ------------------------------------------------------------------------- */

/** Who an account belongs to. */
export const USER_TYPE = Object.freeze(["subscriber", "staff"]);

/** Lifecycle of an account. Only "active" staff keep their permissions. */
export const USER_STATUS = Object.freeze(["active", "suspended", "deleted"]);

/** The admin modules a role can grant actions on. These values must equal the
 *  sidebar keys in src/config/adminNav.js. */
export const PERMISSION_MODULE = Object.freeze([
  "dashboard",
  "titles",
  "series",
  "collections",
  "people",
  "genres_tags",
  "video_assets",
  "rights",
  "publishing",
  "homepage_rows",
  "banners",
  "subscribers",
  "profiles_devices",
  "support_tickets",
  "canned_replies",
  "help_articles",
  "data_requests",
  "plans",
  "subscriptions",
  "transactions",
  "invoices",
  "refunds",
  "coupons",
  "campaigns",
  "content_requests",
  "notifications",
  "templates",
  "broadcasts",
  "analytics",
  "reports",
  "exports",
  "staff_roles",
  "settings",
  "feature_flags",
  "providers",
  "integration_events",
  "audit_log",
  "dev_mailbox",
]);

/** How an external provider is wired: nothing real, sandbox credentials or the
 *  live vendor. */
export const PROVIDER_MODE = Object.freeze(["simulated", "sandbox", "live"]);

/** Product capabilities that providers or settings can enable. */
export const CAPABILITY = Object.freeze([
  "payments",
  "video",
  "drm",
  "email",
  "sms",
  "whatsapp",
  "push",
  "geo",
  "search",
  "recommendations",
  "analytics_events",
]);

/** The actions a permission check can grant. */
export const PERMISSION_ACTION = Object.freeze([
  "view",
  "create",
  "edit",
  "delete",
  "approve",
  "export",
]);

/** The shape of a system setting value. */
export const SETTING_VALUE_TYPE = Object.freeze(["string", "number", "boolean", "json"]);

/** Lifecycle of an inbound provider event. */
export const INTEGRATION_PROCESSING_STATUS = Object.freeze([
  "received",
  "processed",
  "ignored_duplicate",
  "failed",
]);

/** Lifecycle of a message we send a subscriber. */
export const OUTBOUND_MESSAGE_STATUS = Object.freeze(["queued", "simulated", "sent", "failed"]);

/** Channel a message travels on. */
export const MESSAGE_CHANNEL = Object.freeze(["email", "sms", "push", "in_app", "whatsapp"]);

/** Lifecycle of a subscriber account. */
export const ACCOUNT_STATUS = Object.freeze(["active", "suspended", "closed"]);

/** What kind of hardware a device is. */
export const DEVICE_TYPE = Object.freeze(["desktop", "mobile", "tablet", "tv", "other"]);

/** Lifecycle of a registered device. */
export const DEVICE_STATUS = Object.freeze(["active", "revoked"]);

/** The consents an account holder can give. */
export const CONSENT_TYPE = Object.freeze(["terms", "privacy", "marketing_email", "marketing_sms"]);

/** The kinds of privacy request a subscriber can raise. */
export const DATA_REQUEST_TYPE = Object.freeze(["access", "correction", "deletion"]);

/** Lifecycle of a privacy request. */
export const DATA_REQUEST_STATUS = Object.freeze(["open", "in_progress", "completed", "rejected"]);

/** The legal documents the service publishes. */
export const LEGAL_DOC_TYPE = Object.freeze(["privacy", "terms", "refund", "grievance", "cookies"]);

/* ---------------------------------------------------------------------------
 * Catalogue (P08/P09).
 * ------------------------------------------------------------------------- */

/** What a catalogue entry is. */
export const TITLE_TYPE = Object.freeze(["movie", "series"]);

/** The review-and-publish lifecycle of a title, season or episode. */
export const CONTENT_STATUS = Object.freeze([
  "draft",
  "in_review",
  "approved",
  "scheduled",
  "published",
  "unpublished",
  "archived",
]);

/** How a title's territory list is read. */
export const TERRITORY_MODE = Object.freeze(["allow", "block"]);

/** What kind of label a tag is. */
export const TAG_TYPE = Object.freeze(["tag", "mood", "category"]);

/** The jobs a person is credited for. */
export const CREDIT_ROLE = Object.freeze(["actor", "director", "writer", "producer", "music"]);

/** Which permission module a title type is governed by. */
export const TITLE_MODULE = Object.freeze({ movie: "titles", series: "series" });

/* ---------------------------------------------------------------------------
 * Artwork, video, rights and collections (P10/P11/P12).
 * ------------------------------------------------------------------------- */

/** What record an artwork belongs to. */
export const ARTWORK_OWNER_TYPE = Object.freeze([
  "title",
  "season",
  "episode",
  "collection",
  "person",
]);

/** The artwork slots every owner can hold. */
export const ARTWORK_TYPE = Object.freeze([
  "poster",
  "landscape",
  "hero",
  "mobile_hero",
  "logo",
  "thumbnail",
]);

/** What record a video asset belongs to. */
export const VIDEO_OWNER_TYPE = Object.freeze(["title", "episode"]);

/** What an asset is used for. */
export const VIDEO_ASSET_ROLE = Object.freeze(["main", "trailer", "extra"]);

/** Lifecycle of a video asset at the provider. */
export const VIDEO_STATUS = Object.freeze(["uploading", "processing", "ready", "failed"]);

/** What a subtitle file is. */
export const SUBTITLE_KIND = Object.freeze(["subtitles", "captions", "sdh"]);

/** What an audio track is. */
export const AUDIO_KIND = Object.freeze(["main", "dub", "description"]);

/** Lifecycle of a licensor. */
export const LICENSOR_STATUS = Object.freeze(["active", "inactive"]);

/** How a licensor is paid. */
export const ROYALTY_MODEL = Object.freeze(["flat_fee", "revenue_share", "minimum_guarantee"]);

/** What a collection is. */
export const COLLECTION_TYPE = Object.freeze(["collection", "franchise"]);

/** Where a licence window sits relative to now. */
export const LICENCE_WINDOW_STATE = Object.freeze(["active", "upcoming", "expired"]);

/* ---------------------------------------------------------------------------
 * Homepage builder and banners (P13).
 * ------------------------------------------------------------------------- */

/** What fills a homepage row. */
export const HOMEPAGE_ROW_TYPE = Object.freeze([
  "curated",
  "genre",
  "new",
  "coming_soon",
  "trending",
  "top10",
  "collection",
  "continue_watching",
  "my_list",
  "because_you_watched",
  "live_now",
  "live_channels",
  "shorts",
]);

/** What the hero banner's button does. */
export const BANNER_CTA = Object.freeze(["play", "details"]);

/* ---------------------------------------------------------------------------
 * Playback and engagement (P16).
 * ------------------------------------------------------------------------- */

/** Where a playback session sits. */
export const PLAYBACK_SESSION_STATUS = Object.freeze(["active", "ended", "expired", "revoked"]);

/** A profile's thumbs vote on a title. */
export const RATING_VALUE = Object.freeze(["up", "down"]);

/** What a reminder waits for. */
export const REMINDER_TYPE = Object.freeze(["release", "new_episode"]);

/** The kinds of notification the bell carries. */
export const NOTIFICATION_TYPE = Object.freeze(["release", "new_episode", "account", "system"]);

/* ---------------------------------------------------------------------------
 * Billing and subscriptions (P20–P23).
 * ------------------------------------------------------------------------- */

/** How often a price bills. */
export const PLAN_PERIOD = Object.freeze(["monthly", "quarterly", "semi_annual", "annual"]);

/** Months covered by one billing period, in the same order as PLAN_PERIOD. */
export const PLAN_PERIOD_MONTHS = Object.freeze({
  monthly: 1,
  quarterly: 3,
  semi_annual: 6,
  annual: 12,
});

/** The best video quality a plan unlocks. */
export const MAX_QUALITY = Object.freeze(["sd", "hd", "fhd", "uhd"]);

/** Lifecycle of a subscription. Only the first four can watch. */
export const SUBSCRIPTION_STATUS = Object.freeze([
  "trialing",
  "active",
  "past_due",
  "grace",
  "cancelled",
  "expired",
]);

/** Statuses that grant access. */
export const ENTITLED_STATUS = Object.freeze(["trialing", "active", "past_due", "grace"]);

/** Where a subscription came from. */
export const SUBSCRIPTION_SOURCE = Object.freeze(["web", "admin", "gift", "telco", "b2b"]);

/** What a saved payment method is. */
export const PAYMENT_METHOD_TYPE = Object.freeze([
  "card",
  "upi",
  "wallet",
  "bank_transfer",
  "mobile_money",
]);

/** A transaction is money in (charge) or out (refund). */
export const TXN_TYPE = Object.freeze(["charge", "refund"]);

/** Where a transaction sits. */
export const TXN_STATUS = Object.freeze(["pending", "succeeded", "failed"]);

/** Lifecycle of a refund request. */
export const REFUND_STATUS = Object.freeze(["requested", "approved", "processed", "rejected"]);

/* ---------------------------------------------------------------------------
 * Coupons, campaigns, exports and analytics (P24/P25/P28).
 * ------------------------------------------------------------------------- */

/** What a discount code does. */
export const COUPON_TYPE = Object.freeze(["percent", "fixed", "free_period"]);

/** What an offer campaign is for. */
export const CAMPAIGN_TYPE = Object.freeze(["promotion", "win_back", "seasonal", "partner"]);

/** Lifecycle of an offer campaign. */
export const CAMPAIGN_STATUS = Object.freeze(["draft", "active", "paused", "ended"]);

/** Lifecycle of a CSV export job. */
export const EXPORT_STATUS = Object.freeze(["queued", "completed", "failed"]);

/** The date ranges the dashboard, reports and analytics screens offer, in days. */
export const REPORT_DAY_RANGES = Object.freeze([7, 30, 90]);

/** The entities an admin may export. */
export const EXPORT_ENTITY = Object.freeze([
  "subscribers",
  "subscriptions",
  "transactions",
  "invoices",
  "titles",
  "title_stats",
]);

/** Every error code the data adapter produces. Every layer above reports failures
 *  with one of these, so the UI can translate `errors.<code>`. */
export const ERROR_CODES = Object.freeze([
  "unauthenticated",
  "forbidden",
  "not_found",
  "validation",
  "conflict",
  "account_suspended",
  "rate_limited",
  "network",
  "server",
  "unknown",
]);