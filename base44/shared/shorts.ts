/**
 * Shorts — vertical clips cut from titles we hold rights for. Portable:
 * rules, ranking and a repository factory. No Base44 import, so the Node.js
 * API reuses this file untouched.
 *
 * A Short is one of two kinds:
 *   clip     — cut from a catalogue title; the linked title decides whether it
 *              may be shown (published, in territory, licence window with
 *              clip_rights, maturity) and whether it is playable or upcoming.
 *   original — standalone short-form content we own or license; its own rights
 *              record decides where and how long it may be shown.
 */
import { notFound, validation } from "./authz.ts";
import { isTitleAvailable, toMs, windowCoversCountry, windowIsActive } from "./rightsRules.ts";
import { KIDS_MAX_MIN_AGE } from "./accounts.ts";

export const SHORT_STATUSES = Object.freeze(["draft", "in_review", "published", "archived"]);
export const SHORT_MIN_SEC = 5;
export const SHORT_MAX_SEC = 90;
export const SHORT_MAX_BYTES = 200 * 1024 * 1024;
export const SHORT_RATIO_MIN = 1.6;
export const SHORT_RATIO_MAX = 1.9;
export const SHORT_MAX_FEATURED = 3;
export const SHORTS_PAGE_SIZE = 10;

export const SHORT_TYPES = Object.freeze(["clip", "original"]);
export const SHORT_CTA_TYPES = Object.freeze(["none", "title", "collection", "live_channel", "plans"]);

/** The label a CTA falls back to when the editor leaves it empty. */
export const SHORT_CTA_LABELS = Object.freeze({
  title: "Watch now",
  collection: "Explore",
  live_channel: "Watch live",
  plans: "See plans",
});

export const SHORT_RIGHTS_WARN_DAYS = Object.freeze([30, 7]);

export const SHORT_TOKEN_TTL_SEC = 3600;
export const SHORT_EVENT_BATCH_MAX = 50;
export const SHORT_EVENT_RATE_MAX = 300;
export const SHORT_EVENT_RATE_WINDOW_MIN = 10;
export const SHORT_DUPLICATE_WINDOW_SEC = 2;
export const SHORT_EVENT_RETENTION_DAYS = 90;
export const SHORT_NEW_DAYS = 14;
export const SHORT_COMPLETED_SUPPRESS_DAYS = 7;
export const SHORT_FULL_TITLE_WINDOW_MIN = 30;
export const SHORT_VISITOR_MAX_MIN_AGE = 12;

export const SHORT_AVAILABILITY = Object.freeze([
  "playable",
  "upcoming",
  "needs_subscription",
  "needs_upgrade",
]);

export const SHORT_EVENTS = Object.freeze([
  "impression",
  "view_3s",
  "complete",
  "like",
  "unlike",
  "share",
  "full_title_click",
  "remind_click",
  "mute_toggle",
  "cta_click",
  "plans_click",
]);

/** The series key a "More from …" link matches on: trimmed and case-folded. */
export function seriesKey(name) {
  return String(name ?? "").trim().toLowerCase();
}

/** Which statuses an action may lead to. */
export const SHORT_TRANSITIONS = Object.freeze({
  submit: { from: ["draft", "in_review"], to: "in_review" },
  approve: { from: ["in_review"], to: "in_review" },
  publish: { from: ["in_review", "published", "archived"], to: "published" },
  archive: { from: ["draft", "in_review", "published"], to: "archived" },
  reopen: { from: ["archived", "in_review"], to: "draft" },
});

/* ---------------------------- upload validation --------------------------- */

/**
 * validateClipUpload({ name, mime, size, duration_sec, width, height })
 * Every message says exactly what has to change.
 */
export function validateClipUpload(input) {
  const name = String(input?.name ?? "");
  const mime = String(input?.mime ?? "").toLowerCase();
  const size = Number(input?.size);
  const duration = Number(input?.duration_sec);
  const width = Number(input?.width);
  const height = Number(input?.height);

  if (!/\.mp4$/i.test(name) || (mime && mime !== "video/mp4")) {
    throw validation("Upload an MP4 clip (H.264 video with AAC audio).");
  }
  if (!Number.isFinite(size) || size <= 0) {
    throw validation("That file could not be read. Try uploading it again.");
  }
  if (size > SHORT_MAX_BYTES) {
    throw validation(`Clips must be 200 MB or smaller — this one is ${Math.round(size / (1024 * 1024))} MB.`);
  }
  if (!Number.isFinite(duration) || duration < SHORT_MIN_SEC || duration > SHORT_MAX_SEC) {
    throw validation(
      `Clips must be between ${SHORT_MIN_SEC} and ${SHORT_MAX_SEC} seconds — this one is ${
        Number.isFinite(duration) ? Math.round(duration) : 0
      } s.`,
    );
  }
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw validation("The clip's dimensions could not be read.");
  }
  const ratio = height / width;
  if (ratio < SHORT_RATIO_MIN || ratio > SHORT_RATIO_MAX) {
    throw validation("This clip is not vertical (9:16).");
  }
  return {
    duration_sec: Math.round(duration),
    width: Math.round(width),
    height: Math.round(height),
  };
}

/* ------------------------------- availability ----------------------------- */

/** The active window that lets us cut clips for this country, or null. */
export function clipWindow(windows, country, now) {
  const at = toMs(String(now ?? "")) || Date.now();
  return (
    (windows ?? []).find(
      (row) =>
        windowIsActive(row, at) &&
        windowCoversCountry(row, country) &&
        row.clip_rights !== false,
    ) ?? null
  );
}

/** An original Short's territory cover: allowed list wins over the block list. */
export function countryAllowed(short, country) {
  const code = String(country ?? "").toUpperCase();
  if (!code) return true;
  const blocked = (short?.blocked_countries ?? []).map((row) => String(row).toUpperCase());
  if (blocked.includes(code)) return false;
  const allowed = (short?.allowed_countries ?? []).map((row) => String(row).toUpperCase());
  return allowed.length === 0 || allowed.includes(code);
}

/** Originals: confirmed, inside the rights period, and in the viewer's country. */
export function originalRightsOpen(short, country, now) {
  if (short?.rights_confirmed !== true) return false;
  const at = toMs(String(now ?? "")) || Date.now();
  const start = toMs(short?.rights_start);
  if (Number.isFinite(start) && start > at) return false;
  const end = toMs(short?.rights_end);
  if (Number.isFinite(end) && end <= at) return false;
  return countryAllowed(short, country);
}

/** Why an original cannot be submitted or published, or "" when it can. */
export function originalRightsIssue(short, now) {
  if (short?.short_type !== "original") return "";
  if (!short?.rights_owner_id) return "Record who owns the rights to this short before sending it for review.";
  // An empty end date means no expiry — only the start is required.
  if (!short?.rights_start) {
    return "Add the rights start date before sending this short for review.";
  }
  if (short?.rights_confirmed !== true) {
    return "Confirm that we hold the rights to show this short in the selected countries for this period.";
  }
  const at = toMs(String(now ?? "")) || Date.now();
  const start = toMs(short?.rights_start);
  const end = toMs(short?.rights_end);
  if (Number.isFinite(end) && end <= at) return "These rights have expired. Update the rights period before publishing.";
  if (Number.isFinite(start) && start > at) return "These rights have not started yet.";
  return "";
}

/**
 * shortAvailability(short, { title, windows, country, plan_tier, now, signed_in })
 * → { availability, release_date } or null when the Short must not be shown.
 */
export function shortAvailability(short, ctx) {
  const { title, windows, country, plan_tier, now, signed_in } = ctx ?? {};

  // An original stands on its own rights record, never on a title's licence.
  if (short?.short_type === "original") {
    if (short.status !== "published") return null;
    const at = toMs(String(now ?? "")) || Date.now();
    const publishMs = toMs(short.publish_at);
    if (Number.isFinite(publishMs) && publishMs > at) return null;
    if (!originalRightsOpen(short, country, now)) return null;
    return { availability: "playable", release_date: "" };
  }

  if (!title || title.deleted_at) return null;
  if (title.status !== "published" && title.status !== "scheduled") return null;
  const at = toMs(String(now ?? "")) || Date.now();
  const unpublishAt = toMs(title.unpublish_at);
  if (Number.isFinite(unpublishAt) && unpublishAt <= at) return null;

  // No clip rights, no clip.
  if (!clipWindow(windows, country, now)) return null;

  const publishMs = toMs(title.publish_at);
  const upcoming = title.status === "scheduled" || (Number.isFinite(publishMs) && publishMs > at);
  if (upcoming) {
    const atPublish = Number.isFinite(publishMs) ? publishMs : at;
    const covered = (windows ?? []).some((row) => {
      const start = toMs(row.start_at);
      const end = toMs(row.end_at);
      return (
        Number.isFinite(start) &&
        Number.isFinite(end) &&
        atPublish >= start &&
        atPublish < end &&
        windowCoversCountry(row, country) &&
        row.clip_rights !== false
      );
    });
    if (!covered) return null;
    return { availability: "upcoming", release_date: title.publish_at ?? "" };
  }

  const verdict = isTitleAvailable(title, windows, country, plan_tier, now);
  if (verdict.available) return { availability: "playable", release_date: "" };

  const reasons = verdict.reasons ?? [];
  const onlyPlan = reasons.length > 0 && reasons.every((reason) =>
    ["plan_tier_too_low", "plan_not_in_window"].includes(reason),
  );
  if (onlyPlan) {
    return {
      availability: signed_in ? "needs_upgrade" : "needs_subscription",
      release_date: "",
    };
  }
  return null;
}

/** The maturity ceiling a Short must sit under. */
export function maturityLimitFor({ profile, ratings, signedIn }) {
  if (!signedIn) return SHORT_VISITOR_MAX_MIN_AGE;
  const mine = (ratings ?? []).find((row) => row.id === profile?.maturity_rating_id);
  const age = Number(mine?.min_age);
  const limit = Number.isFinite(age) ? age : 18;
  return profile?.is_kids ? Math.min(limit, KIDS_MAX_MIN_AGE) : limit;
}

export function shortRatingAge(short, ratings) {
  const rating = (ratings ?? []).find((row) => row.id === short?.maturity_rating_id);
  return Number(rating?.min_age ?? 0);
}

/* --------------------------------- ranking -------------------------------- */

/**
 * rankShorts(items, options) — the one place feed order is decided.
 *
 *  1. up to three featured Shorts by featured_rank;
 *  2. then 50% personal (genres this profile watched in the last 30 days),
 *     30% popular (completion rate × recent views), 20% newest (14 days);
 *  3. a Short already completed in the last 7 days is pushed back;
 *  4. a visitor gets featured, then popular, then newest.
 *
 * items: [{ id, is_featured, featured_rank, published_at, genre_ids, views_7,
 *           completion_rate, completed_recently }]
 */
export function rankShorts(items, options = {}) {
  const {
    affinityGenres = [],
    isVisitor = false,
    nowMs = Date.now(),
    exclude = [],
  } = options;
  const skipped = new Set(exclude);
  const pool = (items ?? []).filter((row) => row && !skipped.has(row.id));

  const featured = pool
    .filter((row) => row.is_featured)
    .sort(
      (left, right) =>
        Number(left.featured_rank ?? 0) - Number(right.featured_rank ?? 0) ||
        (toMs(right.published_at) || 0) - (toMs(left.published_at) || 0),
    )
    .slice(0, SHORT_MAX_FEATURED);

  const featuredIds = new Set(featured.map((row) => row.id));
  const affinity = new Set(affinityGenres ?? []);
  const newAfter = nowMs - SHORT_NEW_DAYS * 86400000;

  const scored = pool
    .filter((row) => !featuredIds.has(row.id))
    .map((row) => {
      const genres = row.genre_ids ?? [];
      const personal = affinity.size && genres.length
        ? genres.filter((id) => affinity.has(id)).length / genres.length
        : 0;
      const popular =
        (Math.min(100, Math.max(0, Number(row.completion_rate ?? 0))) / 100) *
        Math.min(1, Number(row.views_7 ?? 0) / 50);
      const publishedMs = toMs(row.published_at) || 0;
      const newest = publishedMs >= newAfter ? Math.min(1, (publishedMs - newAfter) / (SHORT_NEW_DAYS * 86400000) + 0.35) : 0;
      const base = isVisitor
        ? 0.6 * popular + 0.4 * newest
        : 0.5 * personal + 0.3 * popular + 0.2 * newest;
      const penalty = row.completed_recently ? 0.15 : 0;
      return { row, score: base - penalty };
    })
    .sort(
      (left, right) =>
        right.score - left.score ||
        Number(right.row.views_7 ?? 0) - Number(left.row.views_7 ?? 0) ||
        (toMs(right.row.published_at) || 0) - (toMs(left.row.published_at) || 0),
    );

  return [...featured, ...scored.map((entry) => entry.row)];
}

/* ------------------------------ signed media ------------------------------ */

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * A short-lived signed media URL (one hour by default).
 *
 * The signature is the same HMAC the player already receives; the CDN does not
 * verify it yet — that belongs to the streaming pipeline in the handover
 * checklist, so treat this as an expiring, tamper-evident link rather than DRM.
 */
export async function signShortMediaUrl(url, { ttlSec = SHORT_TOKEN_TTL_SEC, secret = "" } = {}) {
  const target = String(url ?? "");
  const exp = Math.floor(Date.now() / 1000) + Math.max(60, Number(ttlSec) || SHORT_TOKEN_TTL_SEC);
  const expiresAt = new Date(exp * 1000).toISOString();
  if (!/^https?:/i.test(target)) return { url: target, expires_at: expiresAt };
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(String(secret ?? "")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${target}|${exp}`),
  );
  const separator = target.includes("?") ? "&" : "?";
  return {
    url: `${target}${separator}exp=${exp}&sig=${base64url(new Uint8Array(signature))}`,
    expires_at: expiresAt,
  };
}

/* ------------------------------- admin input ------------------------------ */

const SHORT_FIELDS = [
  "title",
  "description",
  "language_id",
  "short_type",
  "linked_title_id",
  "linked_episode_id",
  "start_offset_sec",
  "video_file",
  "video_asset_id",
  "poster_image",
  "duration_sec",
  "width",
  "height",
  "maturity_rating_id",
  "rights_owner_id",
  "rights_reference",
  "genre_ids",
  "tag_ids",
  "series_name",
  "episode_number",
  "cta_type",
  "cta_target_id",
  "cta_label",
  "publish_at",
  "is_featured",
  "featured_rank",
];

/** A clean ISO instant, or "" — an unreadable date is a validation error. */
function isoOrEmpty(value, message, fallback = "") {
  const text = String(value ?? "").trim();
  if (!text) return fallback;
  const at = toMs(text);
  if (!Number.isFinite(at)) throw validation(message);
  return new Date(at).toISOString();
}

function cleanIds(value, fallback = []) {
  if (!Array.isArray(value)) return fallback;
  return [...new Set(value.map((row) => String(row ?? "").trim()).filter(Boolean))].slice(0, 30);
}

function cleanCountries(value) {
  return [...new Set((Array.isArray(value) ? value : []).map((row) => String(row ?? "").trim().toUpperCase()).filter((row) => /^[A-Z]{2}$/.test(row)))];
}

export function normalizeShortInput(input, { existing = null, title = null, ratings = [] } = {}, user = null) {
  const patch = {};
  for (const field of SHORT_FIELDS) {
    if (input?.[field] !== undefined) patch[field] = input[field];
  }

  const type = String(input?.short_type ?? existing?.short_type ?? "clip").trim();
  if (!SHORT_TYPES.includes(type)) throw validation("Choose whether this is a clip or an original short.");
  patch.short_type = type;

  const name = String(input?.title ?? existing?.title ?? "").trim();
  if (!name) throw validation("Give the short a title.");
  patch.title = name.slice(0, 80);
  patch.description = String(input?.description ?? existing?.description ?? "").trim().slice(0, 300);

  const videoFile = String(input?.video_file ?? existing?.video_file ?? "").trim();
  const videoAssetId = String(input?.video_asset_id ?? existing?.video_asset_id ?? "").trim();
  if (!videoFile && !videoAssetId) throw validation("Upload the vertical clip, or pick an existing video asset.");
  patch.video_file = videoFile;
  patch.video_asset_id = videoFile ? "" : videoAssetId;

  const poster = String(input?.poster_image ?? existing?.poster_image ?? "").trim();
  if (!poster) throw validation("A poster image is required.");
  patch.poster_image = poster;

  const duration = Number(input?.duration_sec ?? existing?.duration_sec ?? 0);
  if (input?.duration_sec !== undefined && (!Number.isFinite(duration) || duration < SHORT_MIN_SEC || duration > SHORT_MAX_SEC)) {
    throw validation(`Clips must be between ${SHORT_MIN_SEC} and ${SHORT_MAX_SEC} seconds.`);
  }
  patch.duration_sec = Math.round(Number.isFinite(duration) ? duration : 0);
  patch.width = Math.round(Number(input?.width ?? existing?.width ?? 0)) || 0;
  patch.height = Math.round(Number(input?.height ?? existing?.height ?? 0)) || 0;

  const wantedRating = String(input?.maturity_rating_id ?? existing?.maturity_rating_id ?? "").trim();

  if (type === "clip") {
    const linkedTitleId = String(input?.linked_title_id ?? existing?.linked_title_id ?? "").trim();
    if (!linkedTitleId) throw validation("A clip must name the catalogue title it comes from.");
    if (!title || title.deleted_at) throw validation("That title no longer exists.");
    patch.linked_title_id = linkedTitleId;
    patch.linked_episode_id = String(input?.linked_episode_id ?? existing?.linked_episode_id ?? "").trim();
    patch.start_offset_sec = Math.max(
      0,
      Math.round(Number(input?.start_offset_sec ?? existing?.start_offset_sec ?? 0)) || 0,
    );

    // Maturity defaults to the linked title's and may never be lower.
    const titleAge = shortRatingAge({ maturity_rating_id: title.maturity_rating_id }, ratings);
    const ratingId = wantedRating || title.maturity_rating_id || "";
    if (shortRatingAge({ maturity_rating_id: ratingId }, ratings) < titleAge) {
      throw validation("A clip cannot be rated lower than the title it comes from.");
    }
    patch.maturity_rating_id = ratingId;
  } else {
    // An original hangs off its own rights record, never off a title.
    patch.linked_title_id = "";
    patch.linked_episode_id = "";
    patch.start_offset_sec = 0;
    if (!wantedRating) throw validation("Choose a maturity rating for an original short.");
    patch.maturity_rating_id = wantedRating;

    patch.rights_owner_id = String(input?.rights_owner_id ?? existing?.rights_owner_id ?? "").trim();
    patch.rights_reference = String(input?.rights_reference ?? existing?.rights_reference ?? "")
      .trim()
      .slice(0, 160);
    patch.rights_start = isoOrEmpty(
      input?.rights_start ?? existing?.rights_start,
      "Enter a valid rights start date.",
      existing?.rights_start ? String(existing.rights_start) : "",
    );
    patch.rights_end = isoOrEmpty(
      input?.rights_end ?? existing?.rights_end,
      "Enter a valid rights end date.",
      existing?.rights_end ? String(existing.rights_end) : "",
    );
    if (patch.rights_start && patch.rights_end && toMs(patch.rights_end) <= toMs(patch.rights_start)) {
      throw validation("The rights end date must be after the rights start date.");
    }

    patch.allowed_countries = cleanCountries(input?.allowed_countries ?? existing?.allowed_countries);
    patch.blocked_countries = cleanCountries(input?.blocked_countries ?? existing?.blocked_countries);
    patch.genre_ids = cleanIds(input?.genre_ids, existing?.genre_ids ?? []);
    patch.tag_ids = cleanIds(input?.tag_ids, existing?.tag_ids ?? []);
    patch.series_name = String(input?.series_name ?? existing?.series_name ?? "").trim().slice(0, 80);
    patch.episode_number = Math.max(
      0,
      Math.round(Number(input?.episode_number ?? existing?.episode_number ?? 0)) || 0,
    );

    const confirmed = Boolean(input?.rights_confirmed ?? existing?.rights_confirmed);
    patch.rights_confirmed = confirmed;
    patch.rights_confirmed_by = confirmed
      ? existing?.rights_confirmed
        ? existing.rights_confirmed_by ?? ""
        : user?.id ?? ""
      : "";
    patch.rights_confirmed_at = confirmed
      ? existing?.rights_confirmed
        ? existing.rights_confirmed_at ?? ""
        : new Date().toISOString()
      : "";

    // The call to action only ever points inside the app.
    const ctaType = String(input?.cta_type ?? existing?.cta_type ?? "none").trim();
    if (!SHORT_CTA_TYPES.includes(ctaType)) throw validation("Choose a call to action, or none.");
    patch.cta_type = ctaType;
    if (ctaType === "none" || ctaType === "plans") {
      patch.cta_target_id = "";
      patch.cta_label = ctaType === "plans"
        ? String(input?.cta_label ?? existing?.cta_label ?? "").trim().slice(0, 40) ||
          SHORT_CTA_LABELS.plans
        : "";
    } else {
      const targetId = String(input?.cta_target_id ?? existing?.cta_target_id ?? "").trim();
      if (!targetId) throw validation("Choose what the button should open, or set the call to action to none.");
      patch.cta_target_id = targetId;
      patch.cta_label =
        String(input?.cta_label ?? existing?.cta_label ?? "").trim().slice(0, 40) ||
        SHORT_CTA_LABELS[ctaType] ||
        "";
    }
  }

  if (input?.publish_at) {
    const at = toMs(String(input.publish_at));
    if (!Number.isFinite(at)) throw validation("Enter a valid publish date.");
    patch.publish_at = new Date(at).toISOString();
  } else if (existing?.publish_at) {
    patch.publish_at = existing.publish_at;
  }

  patch.is_featured = Boolean(input?.is_featured ?? existing?.is_featured);
  patch.featured_rank = Math.max(0, Math.round(Number(input?.featured_rank ?? existing?.featured_rank ?? 0)) || 0);

  // Status only moves through the workflow actions.
  delete patch.status;
  return patch;
}

/** Everything a feed card needs, and nothing about anyone else. */
export function shortForClient({
  short,
  linked,
  media,
  subtitles = [],
  liked = false,
  like_count = 0,
  in_my_list = false,
  is_kids = false,
  cta = null,
  maturity_code = "",
}) {
  return {
    id: short.id,
    title: short.title,
    description: short.description ?? "",
    short_type: short.short_type === "original" ? "original" : "clip",
    series_name: short.series_name ?? "",
    episode_number: Number(short.episode_number) || 0,
    maturity_code: maturity_code || linked?.maturity_code || "",
    cta: cta ?? { type: "none", label: "", target_id: "", slug: "" },
    poster_image: short.poster_image ?? "",
    duration_sec: Number(short.duration_sec) || 0,
    width: Number(short.width) || 0,
    height: Number(short.height) || 0,
    is_featured: short.is_featured === true,
    published_at: short.publish_at ?? short.created_date ?? "",
    media: media ? { url: media.url, expires_at: media.expires_at } : { url: "", expires_at: "" },
    subtitles: (subtitles ?? []).map((row) => ({
      id: row.id,
      language_code: row.language_code,
      kind: row.kind ?? "subtitles",
      url: row.file_url,
      is_default: row.is_default === true,
    })),
    liked_by_me: liked,
    like_count,
    in_my_list,
    is_kids,
    linked_title: linked,
  };
}

/* ------------------------------ repository -------------------------------- */

export function createShortsRepository(base44) {
  const db = base44.asServiceRole.entities;
  const shorts = db.Short;
  const likes = db.ShortLike;
  const events = db.ShortEvent;
  const stats = db.ShortDailyStat;
  const titles = db.Title;
  const windows = db.LicenceWindow;
  const ratings = db.MaturityRating;
  const subtitles = db.SubtitleTrack;
  const videoAssets = db.VideoAsset;
  const profiles = db.Profile;
  const accounts = db.Account;
  const subscriptions = db.Subscription;
  const planPrices = db.PlanPrice;
  const plans = db.Plan;
  const watchlist = db.WatchlistItem;
  const reminders = db.Reminder;
  const progress = db.PlaybackProgress;
  const titleGenres = db.TitleGenre;
  const history = db.ContentStatusHistory;
  const audit = db.AuditLog;
  const settings = db.SystemSetting;
  const localizations = db.TitleLocalization;
  const genreRows = db.Genre;
  const tagRows = db.Tag;
  const licensorRows = db.Licensor;
  const collections = db.Collection;
  const channels = db.LiveChannel;
  const messages = db.OutboundMessage;
  const users = db.User;

  const list = (entity, query, sort, limit) =>
    entity.filter(query ?? {}, sort, limit).catch(() => []);

  return {
    /* shorts */
    getShort: (id) => shorts.get(id).catch(() => null),
    async listShorts(query = {}, { sort = "-created_date", limit = 500 } = {}) {
      return list(shorts, query, sort, limit);
    },
    createShort: (data) => shorts.create(data),
    updateShort: (id, patch) => shorts.update(id, patch),
    async listShortsByIds(ids) {
      const unique = [...new Set((ids ?? []).filter(Boolean))];
      if (!unique.length) return [];
      return list(shorts, { id: { $in: unique } }, "-created_date", unique.length);
    },

    /* catalogue */
    getTitle: (id) => titles.get(id).catch(() => null),
    async listTitlesByIds(ids) {
      const unique = [...new Set((ids ?? []).filter(Boolean))];
      if (!unique.length) return [];
      return list(titles, { id: { $in: unique } }, "-publish_at", unique.length);
    },
    async listLocalizationsByTitleIds(ids) {
      const unique = [...new Set((ids ?? []).filter(Boolean))];
      if (!unique.length) return [];
      return list(localizations, { title_id: { $in: unique } }, "-created_date", 2000);
    },
    listLicenceWindows: (titleId) => list(windows, { title_id: titleId }, "start_at", 200),
    async listLicenceWindowsByTitleIds(ids) {
      const unique = [...new Set((ids ?? []).filter(Boolean))];
      if (!unique.length) return [];
      return list(windows, { title_id: { $in: unique } }, "start_at", 2000);
    },
    listRatings: () => list(ratings, {}, "min_age", 50),
    getRating: (id) => ratings.get(id).catch(() => null),
    async listGenresByTitleIds(ids) {
      const unique = [...new Set((ids ?? []).filter(Boolean))];
      if (!unique.length) return [];
      return list(titleGenres, { title_id: { $in: unique } }, "-created_date", 2000);
    },
    getVideoAsset: (id) => videoAssets.get(id).catch(() => null),
    async listVideoAssets() {
      return list(videoAssets, {}, "-created_date", 200);
    },

    /* originals: rights holders, taxonomy and call-to-action targets */
    getCollection: (id) => collections.get(id).catch(() => null),
    async listCollections() {
      return list(collections, {}, "name", 300);
    },
    getLiveChannel: (id) => channels.get(id).catch(() => null),
    async listLiveChannels() {
      return list(channels, {}, "sort_order", 300);
    },
    async listGenres() {
      return list(genreRows, {}, "name", 300);
    },
    async listTags() {
      return list(tagRows, {}, "name", 300);
    },
    async listLicensors() {
      return list(licensorRows, {}, "name", 300);
    },
    getLicensor: (id) => licensorRows.get(id).catch(() => null),
    createLicensor: (data) => licensorRows.create(data),

    /* rights reminders */
    async listMessagesByTemplate(templateCode) {
      return list(messages, { template_code: templateCode }, "-created_date", 2000);
    },
    createMessage: (row) => messages.create(row),
    async listStaffUsers() {
      return list(users, {}, "-created_date", 500);
    },

    /* subtitles */
    async listSubtitlesByShortIds(ids) {
      const unique = [...new Set((ids ?? []).filter(Boolean))];
      if (!unique.length) return [];
      return list(subtitles, { short_id: { $in: unique } }, "language_code", 500);
    },
    createSubtitle: (data) => subtitles.create(data),

    /* accounts */
    getProfile: (id) => profiles.get(id).catch(() => null),
    getAccount: (id) => accounts.get(id).catch(() => null),
    async planTierForAccount(accountId) {
      if (!accountId) return 0;
      const rows = await list(subscriptions, { account_id: accountId }, "-created_date", 10);
      const entitled = rows.find((row) => ["trialing", "active", "past_due", "grace"].includes(row.status));
      if (!entitled) return 0;
      const price = entitled.plan_price_id ? await planPrices.get(entitled.plan_price_id).catch(() => null) : null;
      const plan = price?.plan_id ? await plans.get(price.plan_id).catch(() => null) : null;
      return Number(plan?.tier_rank ?? 0);
    },

    /* likes */
    async findLike(shortId, profileId) {
      const rows = await list(likes, { short_id: shortId, profile_id: profileId }, "-created_date", 5);
      return rows[0] ?? null;
    },
    createLike: (data) => likes.create(data),
    deleteLike: (id) => likes.delete(id),
    async listLikesByProfile(profileId) {
      if (!profileId) return [];
      return list(likes, { profile_id: profileId }, "-created_date", 500);
    },
    async countLikesByShortIds(ids) {
      const unique = [...new Set((ids ?? []).filter(Boolean))];
      if (!unique.length) return new Map();
      const rows = await list(likes, { short_id: { $in: unique } }, "-created_date", 5000);
      const counts = new Map();
      for (const row of rows) counts.set(row.short_id, (counts.get(row.short_id) ?? 0) + 1);
      return counts;
    },

    /* events */
    async createEvents(rows) {
      if (!rows?.length) return [];
      return events.bulkCreate(rows);
    },
    async listEvents(query, { sort = "-created_date", limit = 500 } = {}) {
      return list(events, query, sort, limit);
    },
    async deleteEventsBefore(cutoffIso) {
      return events.deleteMany({ created_date: { $lt: cutoffIso } }).catch(() => ({ deleted: 0 }));
    },

    /* stats */
    async listStatsByShort(shortId, fromDate = "") {
      const query = { short_id: shortId };
      if (fromDate) query.date = { $gte: fromDate };
      return list(stats, query, "date", 400);
    },
    async listStatsForDate(date) {
      return list(stats, { date }, "-created_date", 1000);
    },
    async listStatsSince(fromDate, limit = 2000) {
      return list(stats, { date: { $gte: fromDate } }, "-date", limit);
    },
    async findStat(shortId, date) {
      const rows = await list(stats, { short_id: shortId, date }, "-created_date", 1);
      return rows[0] ?? null;
    },
    createStat: (data) => stats.create(data),
    updateStat: (id, patch) => stats.update(id, patch),

    /* engagement */
    async findWatchlistItem(profileId, titleId) {
      if (!profileId) return null;
      const rows = await list(watchlist, { profile_id: profileId, title_id: titleId }, "-created_date", 5);
      return rows[0] ?? null;
    },
    createWatchlistItem: (data) => watchlist.create(data),
    deleteWatchlistItem: (id) => watchlist.delete(id),
    async findReminder(profileId, titleId) {
      const rows = await list(reminders, { profile_id: profileId, title_id: titleId }, "-created_date", 5);
      return rows[0] ?? null;
    },
    createReminder: (data) => reminders.create(data),
    async listProgressByProfile(profileId) {
      if (!profileId) return [];
      return list(progress, { profile_id: profileId }, "-last_watched_at", 300);
    },

    /* settings, history, audit */
    async getSetting(key) {
      const rows = await list(settings, { key }, "-created_date", 1);
      return rows[0] ?? null;
    },
    createHistory: (row) => history.create(row),
    async listHistory(shortId) {
      return list(history, { entity_type: "short", entity_id: shortId }, "-created_date", 50);
    },
    createAudit: (row) => audit.create(row),
  };
}

export default rankShorts;