/**
 * Live TV — portable.
 *
 * The rules that decide whether a channel may go live, whether a profile in a
 * country may watch it, what the guide shows and how a playable URL is signed.
 * Pure functions plus a repository factory: no Base44 import, so the Node.js
 * API reuses this file.
 *
 * The raw stream URL never leaves the server: channelView() deliberately omits
 * it, and signLiveUrl() is the one place a playable URL is produced, so another
 * CDN's signing scheme is a new branch here and nothing else.
 */
import { num, toMs } from "./playback.ts";

export const LIVE_CATEGORIES = Object.freeze([
  "news",
  "entertainment",
  "sports",
  "movies",
  "music",
  "kids",
  "religious",
  "other",
]);

export const LIVE_STATUSES = Object.freeze(["draft", "active", "suspended", "archived"]);
export const TOKEN_METHODS = Object.freeze(["query_hmac_sha256", "none"]);
export const LIVE_HEARTBEAT_SEC = 30;
export const LIVE_SESSION_TIMEOUT_SEC = 90;
export const MANIFEST_FRESHNESS_HOURS = 24;

/** The codes live_playbackStart answers with, in the order it checks them. */
export const LIVE_ERROR = Object.freeze({
  SIGN_IN_REQUIRED: "SIGN_IN_REQUIRED",
  ACCOUNT_SUSPENDED: "ACCOUNT_SUSPENDED",
  UPGRADE_REQUIRED: "UPGRADE_REQUIRED",
  CHANNEL_UNAVAILABLE: "CHANNEL_UNAVAILABLE",
  NOT_AVAILABLE_IN_REGION: "NOT_AVAILABLE_IN_REGION",
  PROFILE_RESTRICTED: "PROFILE_RESTRICTED",
  STREAM_LIMIT: "STREAM_LIMIT",
});

export class LiveError extends Error {
  constructor(code, message, status = 403, details = null) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

/* ------------------------------- validation ------------------------------- */

/** https and an HLS manifest path — the only shape we will hand a player. */
export function isHttpsHlsUrl(value) {
  try {
    const parsed = new URL(String(value ?? ""));
    return parsed.protocol === "https:" && /\.m3u8$/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

export function slugify(value) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Only the four documented keys ever survive; the secret VALUE is never stored. */
export function normalizeTokenConfig(input) {
  const source = input ?? {};
  const method = TOKEN_METHODS.includes(source.method) ? source.method : "none";
  return {
    method,
    param_name:
      String(source.param_name ?? "token")
        .replace(/[^a-zA-Z0-9_]/g, "")
        .slice(0, 30) || "token",
    expiry_seconds: Math.min(86400, Math.max(30, num(source.expiry_seconds, 300))),
    secret_name: String(source.secret_name ?? "").trim().slice(0, 120),
  };
}

/* ------------------------------- contracts -------------------------------- */

export function contractState(channel, nowMs = Date.now()) {
  const start = toMs(channel?.contract_start);
  const end = toMs(channel?.contract_end);
  const hasDates = Number.isFinite(start) && Number.isFinite(end);
  return {
    has_dates: hasDates,
    begun: Number.isFinite(start) ? nowMs >= start : false,
    not_ended: Number.isFinite(end) ? nowMs <= end : false,
    valid: hasDates && nowMs >= start && nowMs <= end,
    days_left: Number.isFinite(end) ? Math.ceil((end - nowMs) / 86400000) : null,
  };
}

/** A test channel carries no licence dates; every other channel must be inside them. */
export function inContract(channel, nowMs = Date.now()) {
  return channel?.is_test === true ? true : contractState(channel, nowMs).valid;
}

/** A manifest check counts for a day; activation needs a fresh one. */
export function manifestFresh(channel, nowMs = Date.now()) {
  if (channel?.manifest_check_ok !== true) return false;
  const at = toMs(channel?.manifest_checked_at);
  return Number.isFinite(at) && nowMs - at <= MANIFEST_FRESHNESS_HOURS * 3600000;
}

/**
 * Part 2: every condition that must hold before a channel may be "active".
 * The same list powers the admin checklist, so what an operator sees is exactly
 * what the backend enforces.
 */
export function activationChecklist(channel, { nowMs = Date.now(), environment = "development" } = {}) {
  const contract = contractState(channel, nowMs);
  // A test channel carries no licence, so those four conditions do not apply to
  // it; every other channel must prove all of them.
  const test = channel?.is_test === true;
  const items = [
    { key: "licensor", ok: test || Boolean(channel?.licensor_id), optional: test },
    { key: "contract_ref", ok: test || Boolean(String(channel?.contract_ref ?? "").trim()), optional: test },
    { key: "contract_dates", ok: test || (contract.has_dates && contract.valid), optional: test },
    { key: "agreement", ok: test || Boolean(channel?.agreement_file), optional: test },
    {
      key: "signed",
      ok: Boolean(channel?.signed_confirmed_by && channel?.signed_confirmed_at),
    },
    { key: "manifest", ok: manifestFresh(channel, nowMs) },
    { key: "test", ok: !channel?.is_test || environment !== "production" },
  ];
  const missing = items.filter((item) => !item.ok).map((item) => item.key);
  return { items, missing, ready: missing.length === 0 };
}

/** Part 2 guard: throws the reason activation is refused. */
export function assertActivatable(channel, { nowMs = Date.now(), environment = "development" } = {}) {
  const checklist = activationChecklist(channel, { nowMs, environment });
  if (checklist.ready) return checklist;
  throw new LiveError(
    "ACTIVATION_BLOCKED",
    "The channel does not meet every activation condition yet.",
    400,
    { missing: checklist.missing },
  );
}

/* ------------------------------- audience --------------------------------- */

export function countryDecision(channel, country) {
  const code = String(country ?? "").toUpperCase();
  const allowed = (channel?.allowed_countries ?? []).map((item) => String(item).toUpperCase());
  const blocked = (channel?.blocked_countries ?? []).map((item) => String(item).toUpperCase());
  if (code && blocked.includes(code)) return { allowed: false, reason: "blocked" };
  if (allowed.length && !code) return { allowed: false, reason: "unknown_country" };
  if (allowed.length && !allowed.includes(code)) return { allowed: false, reason: "not_listed" };
  return { allowed: true, reason: "" };
}

/** Programme covering `atMs`, or null (the UI then shows "Live programming"). */
export function programmeAt(programmes, atMs = Date.now()) {
  return (
    (programmes ?? []).find((row) => {
      const start = toMs(row.start_at);
      const end = toMs(row.end_at);
      return Number.isFinite(start) && Number.isFinite(end) && start <= atMs && atMs < end;
    }) ?? null
  );
}

export function nextProgramme(programmes, atMs = Date.now()) {
  return (
    (programmes ?? [])
      .filter((row) => toMs(row.start_at) > atMs)
      .sort((left, right) => toMs(left.start_at) - toMs(right.start_at))[0] ?? null
  );
}

export function programmeView(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    start_at: row.start_at,
    end_at: row.end_at,
    genre: row.genre ?? "",
    image: row.image ?? "",
  };
}

/**
 * What a list, the guide, search or a page may contain. No stream URL, no
 * token settings, no contract documents — ever.
 */
export function channelView(channel, { programmes = [], atMs = Date.now() } = {}) {
  if (!channel) return null;
  return {
    id: channel.id,
    slug: channel.slug,
    name: channel.name,
    logo: channel.logo ?? "",
    description: channel.description ?? "",
    category: channel.category ?? "other",
    language_id: channel.language_id ?? "",
    origin_country: channel.origin_country ?? "",
    is_kids: Boolean(channel.is_kids),
    min_plan_tier: num(channel.min_plan_tier, 1),
    status: channel.status ?? "draft",
    is_test: Boolean(channel.is_test),
    health_status: channel.health_status ?? "unknown",
    now: programmeView(programmeAt(programmes, atMs)),
    next: programmeView(nextProgramme(programmes, atMs)),
  };
}

/**
 * Part 4 checks 4–6 (channel state, country, profile). Errors arrive as the
 * codes the subscriber UI translates.
 */
export function decideLiveChannel({
  channel,
  country,
  profile,
  ratings = [],
  environment = "development",
  nowMs = Date.now(),
}) {
  const live =
    channel &&
    channel.status === "active" &&
    inContract(channel, nowMs) &&
    !(channel.is_test && environment === "production");
  if (!live) {
    throw new LiveError(LIVE_ERROR.CHANNEL_UNAVAILABLE, "This channel is not available right now.", 404);
  }
  if (!countryDecision(channel, country).allowed) {
    throw new LiveError(
      LIVE_ERROR.NOT_AVAILABLE_IN_REGION,
      "This channel is not available in your region.",
      403,
    );
  }
  if (profile?.is_kids && !channel.is_kids) {
    throw new LiveError(
      LIVE_ERROR.PROFILE_RESTRICTED,
      "This channel is not available on a kids profile.",
      403,
    );
  }
  const channelRating = (ratings ?? []).find((row) => row.id === channel.maturity_rating_id) ?? null;
  const profileRating = (ratings ?? []).find((row) => row.id === profile?.maturity_rating_id) ?? null;
  if (channelRating && profileRating && num(channelRating.min_age) > num(profileRating.min_age)) {
    throw new LiveError(
      LIVE_ERROR.PROFILE_RESTRICTED,
      "This channel is above this profile's maturity level.",
      403,
    );
  }
  return true;
}

/* ----------------------------- stream signing ----------------------------- */

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * The single place a playable URL is built.
 *
 * query_hmac_sha256: HMAC-SHA256 over "path:expiry" with the named Secret,
 * appended as {param}_expires and {param}_signature. A new CDN scheme is a new
 * branch in this function; callers do not change.
 */
export async function signLiveUrl({ url, tokenConfig, secret, nowMs = Date.now() }) {
  const config = normalizeTokenConfig(tokenConfig);
  if (!url) throw new LiveError(LIVE_ERROR.CHANNEL_UNAVAILABLE, "This channel has no stream.", 404);
  if (config.method === "none") return { url, signed: false, expires_at: "" };
  if (!secret) {
    throw new LiveError(
      LIVE_ERROR.CHANNEL_UNAVAILABLE,
      "This channel's signing secret is not configured.",
      500,
    );
  }
  const parsed = new URL(url);
  const expires = Math.floor(nowMs / 1000) + config.expiry_seconds;
  const signedPath = `${parsed.pathname}${parsed.search}`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`${signedPath}:${expires}`),
  );
  parsed.searchParams.set(`${config.param_name}_expires`, String(expires));
  parsed.searchParams.set(
    `${config.param_name}_signature`,
    base64url(new Uint8Array(signature)),
  );
  return {
    url: parsed.toString(),
    signed: true,
    expires_at: new Date(expires * 1000).toISOString(),
  };
}

/* ------------------------------ health checks ----------------------------- */

/** Variant playlists advertised by a master manifest. */
export function parseMasterManifest(text) {
  const lines = String(text ?? "").split(/\r?\n/);
  const variants = [];
  for (let index = 0; index < lines.length; index += 1) {
    if (!/^#EXT-X-STREAM-INF/i.test(lines[index])) continue;
    for (let next = index + 1; next < lines.length; next += 1) {
      const line = lines[next].trim();
      if (!line || line.startsWith("#")) continue;
      variants.push(line);
      break;
    }
  }
  return { is_master: variants.length > 0, variants };
}

/**
 * ok = answered in under 3 s with a playable variant; degraded = slow, or the
 * master loaded but no variant answered; down = error or timeout.
 */
export function classifyHealth({ httpStatus = 0, latencyMs = 0, isMaster = false, mediaOk = false, error = "" }) {
  if (error || !httpStatus || httpStatus >= 400) {
    return { result: "down", message: error || `HTTP ${httpStatus || "no response"}` };
  }
  if (isMaster && !mediaOk) {
    return { result: "degraded", message: "The master manifest loaded but no variant playlist answered." };
  }
  if (latencyMs > 3000) {
    return { result: "degraded", message: `Slow response (${Math.round(latencyMs)} ms).` };
  }
  return { result: "ok", message: "" };
}

/** Fetch the master manifest and, when it has variants, the first one. */
export async function probeManifest(url, { fetchImpl = fetch, timeoutMs = 10000 } = {}) {
  const started = Date.now();
  const response = await fetchImpl(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: { accept: "application/vnd.apple.mpegurl, application/x-mpegURL, */*" },
  });
  const latencyMs = Date.now() - started;
  const text = response.ok ? await response.text() : "";
  const parsed = parseMasterManifest(text);
  let mediaOk = !parsed.is_master;
  if (response.ok && parsed.is_master) {
    try {
      const variantUrl = new URL(parsed.variants[0], url).toString();
      const media = await fetchImpl(variantUrl, { signal: AbortSignal.timeout(timeoutMs) });
      mediaOk = media.ok;
    } catch {
      mediaOk = false;
    }
  }
  return {
    http_status: response.status,
    latency_ms: latencyMs,
    is_master: parsed.is_master,
    media_ok: mediaOk,
  };
}

/* ============================== REPOSITORY (Base44) ===================== */

/**
 * The "Live now" homepage row: playable channels in contract that have a
 * programme on air right now, each carrying what is on and what follows.
 */
export async function liveNowItems(
  liveRepo,
  { country = "", plan_tier = 1, isKids = false, atMs = Date.now(), limit = 20 } = {},
) {
  const channels = (await liveRepo.listActiveChannels())
    .filter((channel) => inContract(channel, atMs))
    .filter((channel) => !isKids || channel.is_kids === true)
    .filter((channel) => countryDecision(channel, country).allowed)
    .slice(0, limit);

  const items = [];
  for (const channel of channels) {
    const fromIso = new Date(atMs - 6 * 60 * 60 * 1000).toISOString();
    const programmes = await liveRepo.listProgrammes(channel.id, fromIso);
    const view = channelView(channel, { programmes, atMs });
    if (!view?.now) continue;
    items.push({
      channel_id: view.id,
      slug: view.slug,
      name: view.name,
      logo: view.logo,
      category: view.category,
      is_test: view.is_test,
      access: view.min_plan_tier > num(plan_tier, 1) ? "locked" : "playable",
      now: view.now,
      next: view.next,
    });
  }
  return items;
}

/**
 * Who may watch a channel — the four answers the guide gives: playable,
 * subscribe (signed out), upgrade (no plan, or a higher tier needed) and
 * restricted (the profile's maturity rating is lower than the channel's).
 */
export function liveAccess({
  channel,
  signedIn = false,
  entitled = false,
  isStaff = false,
  tier = 0,
  profile = null,
  ratings = [],
} = {}) {
  if (!signedIn) return "subscribe";
  if (!entitled && !isStaff) return "upgrade";
  if (num(channel?.min_plan_tier, 1) > num(tier, 0)) return "upgrade";
  const channelRating = (ratings ?? []).find((row) => row.id === channel?.maturity_rating_id);
  const profileRating = (ratings ?? []).find((row) => row.id === profile?.maturity_rating_id);
  if (channelRating && profileRating && num(channelRating.min_age) > num(profileRating.min_age)) {
    return "restricted";
  }
  return "playable";
}

/**
 * The logo tiles of the "Live TV" rows: every channel the profile may see, in
 * guide order, with its access state and what is on now — never a stream URL.
 */
export async function liveChannelItems(
  liveRepo,
  {
    country = "",
    tier = 0,
    entitled = false,
    signedIn = false,
    isStaff = false,
    profile = null,
    ratings = [],
    isKids = false,
    environment = "development",
    atMs = Date.now(),
    limit = 40,
  } = {},
) {
  const channels = await liveRepo.listActiveChannels();
  const items = [];
  for (const channel of channels) {
    if (!inContract(channel, atMs)) continue;
    if (channel.is_test && environment === "production") continue;
    if (isKids && !channel.is_kids) continue;
    if (!countryDecision(channel, country).allowed) continue;

    const fromIso = new Date(atMs - 2 * 3600000).toISOString();
    const toIso = new Date(atMs + 12 * 3600000).toISOString();
    const programmes = await liveRepo.listProgrammesBetween(channel.id, fromIso, toIso);
    const view = channelView(channel, { programmes, atMs });
    items.push({
      channel_id: view.id,
      slug: view.slug,
      name: view.name,
      logo: view.logo,
      logo_on_light: channel.logo_on_light ?? "",
      category: view.category,
      is_test: view.is_test,
      is_kids: view.is_kids,
      access: liveAccess({ channel, signedIn, entitled, isStaff, tier, profile, ratings }),
      now: view.now,
      next: view.next,
    });
    if (items.length >= limit) break;
  }
  return items;
}

/** How many are watching right now, and where the live minutes went today. */
export async function liveDashboard(liveRepo, { nowMs = Date.now() } = {}) {
  const ms = (value) => {
    const parsed = new Date(value ?? 0).getTime();
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const utcMidnight = new Date(nowMs);
  utcMidnight.setUTCHours(0, 0, 0, 0);
  const sessions = await liveRepo.listLiveSessionsSince(utcMidnight.toISOString(), 500);
  const activeSince = nowMs - LIVE_SESSION_TIMEOUT_SEC * 1000;

  let viewers = 0;
  let seconds = 0;
  const secondsByChannel = new Map();
  for (const session of sessions) {
    const started = ms(session.started_at);
    const heartbeat = ms(session.last_heartbeat_at) || started;
    const ended = ms(session.ended_at) || Math.min(nowMs, heartbeat);
    const lived = Math.max(0, Math.min(ended, nowMs) - started) / 1000;
    seconds += lived;
    if (session.status === "active" && heartbeat >= activeSince) viewers += 1;
    const key = String(session.channel_id ?? "");
    if (key) secondsByChannel.set(key, (secondsByChannel.get(key) ?? 0) + lived);
  }

  const channels = await liveRepo.listChannels();
  const nameById = new Map(channels.map((channel) => [channel.id, channel.name]));
  const topChannels = [...secondsByChannel.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 5)
    .map(([id, lived]) => ({
      channel_id: id,
      name: nameById.get(id) ?? "",
      minutes: Math.round(lived / 60),
    }))
    .filter((row) => row.name && row.minutes > 0);

  return {
    viewers_now: viewers,
    minutes_today: Math.round(seconds / 60),
    top_channels: topChannels,
    channels_down: channels.filter((channel) => channel.health_status === "down").length,
  };
}

export function createLiveRepository(base44) {
  const db = base44.asServiceRole.entities;
  const channels = db.LiveChannel;
  const programmes = db.EpgProgramme;
  const checks = db.LiveHealthCheck;
  const audit = db.AuditLog;
  const notifications = db.Notification;
  const users = db.User;
  const settings = db.SystemSetting;

  return {
    getChannel: (id) => channels.get(id).catch(() => null),
    async getChannelBySlug(slug) {
      const wanted = String(slug ?? "").trim();
      if (!wanted) return null;
      const rows = await channels.filter({ slug: wanted }, "-created_date", 1).catch(() => []);
      return rows[0] ?? null;
    },
    listChannels: () => channels.filter({}, "sort_order", 200).catch(() => []),
    listActiveChannels: () => channels.filter({ status: "active" }, "sort_order", 200).catch(() => []),
    createChannel: (data) => channels.create(data),
    updateChannel: (id, patch) => channels.update(id, patch),
    async listProgrammes(channelId, fromIso) {
      if (!channelId) return [];
      return programmes
        .filter({ channel_id: channelId, end_at: { $gte: fromIso } }, "start_at", 300)
        .catch(() => []);
    },
    countLiveSessionsSince: (iso) =>
      db.PlaybackSession.count({ content_type: "live", started_at: { $gte: iso } }).catch(() => 0),
    listLiveSessionsSince: (iso, limit = 100) =>
      db.PlaybackSession.filter({ content_type: "live", started_at: { $gte: iso } }, "-started_at", limit).catch(() => []),
    createProgramme: (data) => programmes.create(data),
    updateProgramme: (id, patch) => programmes.update(id, patch),
    deleteProgramme: (id) => programmes.delete(id),
    async listProgrammesBetween(channelId, fromIso, toIso) {
      if (!channelId) return [];
      return programmes
        .filter({ channel_id: channelId, start_at: { $lt: toIso }, end_at: { $gt: fromIso } }, "start_at", 500)
        .catch(() => []);
    },
    createCheck: (data) => checks.create(data),
    listChecks: (channelId, limit = 50) =>
      checks.filter({ channel_id: channelId }, "-checked_at", limit).catch(() => []),
    async getSetting(key) {
      const rows = await settings.filter({ key }, "-created_date", 1).catch(() => []);
      return rows[0] ?? null;
    },
    async listAdminUsers() {
      return users.filter({ role: "admin" }, "created_date", 50).catch(() => []);
    },
    createNotification: (data) => notifications.create(data),
    /** Contract notices already sent for this stage, so a nightly run says it once. */
    listNotices: (templateKey, link, sinceIso) =>
      notifications
        .filter({ template_key: templateKey, link, created_date: { $gte: sinceIso } }, "-created_date", 20)
        .catch(() => []),
    /** Programmes that ended before `iso`; the guide keeps a week of history. */
    async deleteProgrammesEndedBefore(iso) {
      const result = await programmes.deleteMany({ end_at: { $lt: iso } }).catch(() => null);
      return Number(result?.deleted ?? result?.count ?? 0) || 0;
    },
    listAssignments: (userId) =>
      db.StaffRoleAssignment.filter({ user_id: userId }, "-created_date", 50).catch(() => []),
    listRolePermissions: () => db.RolePermission.filter({}, "-created_date", 2000).catch(() => []),
    writeAudit: (data) => audit.create(data),
  };
}

export default createLiveRepository;