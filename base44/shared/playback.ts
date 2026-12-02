/**
 * Playback — portable.
 *
 * The rules that decide whether a profile may watch, how a session lives, how
 * progress is stored and what the player is handed. Pure functions plus a
 * repository factory: no Base44 import, so the Node.js API reuses this file.
 *
 * The video and DRM providers are simulators. Real delivery and DRM tokens are
 * issued by our own servers in Milestone 2 — see the TODO on signPlaybackToken.
 */
import { notFound, forbidden, conflict, validation } from "./accounts.ts";
import {
  isTitleUpcoming,
  targetsCountry,
  visibleToProfile,
} from "./discovery.ts";

/* ============================== LOGIC (portable) ========================= */

export const PLAYBACK_SETTING_KEYS = Object.freeze({
  max_streams_default: "playback.max_streams_default",
  session_timeout_sec: "playback.session_timeout_sec",
  completed_threshold_pct: "playback.completed_threshold_pct",
  token_ttl_sec: "playback.token_ttl_sec",
  still_watching_after_episodes: "playback.still_watching_after_episodes",
  progress_save_interval_sec: "playback.progress_save_interval_sec",
  heartbeat_interval_sec: "playback.heartbeat_interval_sec",
});

/** Used when a setting row is missing, so playback never hard-fails. */
export const DEFAULT_PLAYBACK_SETTINGS = Object.freeze({
  max_streams_default: 2,
  // Browsers throttle timers in a hidden tab, so a playing tab may only beat
  // every couple of minutes: the slot has to outlive that silence.
  session_timeout_sec: 180,
  completed_threshold_pct: 90,
  token_ttl_sec: 300,
  still_watching_after_episodes: 3,
  progress_save_interval_sec: 15,
  heartbeat_interval_sec: 60,
});

export const VIDEO_PROVIDER = "simulator_hls";
export const PLAYER_VERSION = "vault-player/1.0";

export function toMs(value) {
  if (!value) return NaN;
  const text = String(value);
  const parsed = Date.parse(/(z|[+-]\d\d:?\d\d)$/i.test(text) ? text : `${text}Z`);
  return Number.isFinite(parsed) ? parsed : Date.parse(text);
}

export function num(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** Settings rows → the values the player and the rules use. */
export function mergePlaybackSettings(rows) {
  const map = { ...DEFAULT_PLAYBACK_SETTINGS };
  for (const row of rows ?? []) {
    for (const [name, key] of Object.entries(PLAYBACK_SETTING_KEYS)) {
      if (row.key === key) {
        const parsed = num(row.value, NaN);
        if (Number.isFinite(parsed)) map[name] = parsed;
      }
    }
  }
  return map;
}

/** A session still holds its slot while it has heartbeated inside the timeout. */
export function isSessionLive(session, timeoutSec, nowMs = Date.now()) {
  if (!session || session.status !== "active") return false;
  const beat = toMs(session.last_heartbeat_at || session.started_at);
  if (!Number.isFinite(beat)) return false;
  return nowMs - beat <= num(timeoutSec, DEFAULT_PLAYBACK_SETTINGS.session_timeout_sec) * 1000;
}

export function liveSessions(sessions, timeoutSec, nowMs = Date.now()) {
  return (sessions ?? []).filter((session) => isSessionLive(session, timeoutSec, nowMs));
}

/** Seconds → "1:05:00" / "5:00". */
export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(num(seconds, 0)));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  const pad = (value) => String(value).padStart(2, "0");
  return hours ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${minutes}:${pad(rest)}`;
}

/** Progress state for one save. */
export function progressState({ position_sec, duration_sec, threshold_pct }) {
  const position = Math.max(0, num(position_sec, 0));
  const duration = Math.max(0, num(duration_sec, 0));
  const percent = duration > 0 ? Math.min(100, Math.round((position / duration) * 1000) / 10) : 0;
  return {
    position_sec: Math.round(position),
    duration_sec: Math.round(duration),
    percent_watched: percent,
    is_completed: percent >= num(threshold_pct, DEFAULT_PLAYBACK_SETTINGS.completed_threshold_pct),
  };
}

/* ------------------------------ the token ------------------------------- */

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function bufferToBase64url(buffer) {
  return base64url(new Uint8Array(buffer));
}

/**
 * A short-lived signed playback token.
 *
 * TODO: replaced by real DRM/CDN tokens issued by our own servers. Until then
 * the HMAC with SIMULATOR_SIGNING_SECRET is the whole authorisation the
 * simulated player receives.
 */
export async function signPlaybackToken({ session_id, profile_id, ttl_sec, secret }) {
  const exp = Math.floor(Date.now() / 1000) + Math.max(30, num(ttl_sec, 300));
  const payload = `${session_id}.${profile_id}.${exp}`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(String(secret ?? "")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return {
    token: `${payload}.${bufferToBase64url(signature)}`,
    token_ref: `${session_id}.${exp}`,
    expires_at: new Date(exp * 1000).toISOString(),
  };
}

/* --------------------------- provider simulators ------------------------ */

/** VideoProvider simulator: the asset carries the URL it serves. */
export function getPlaybackUrl(asset, fallbackUrl = "") {
  return String(asset?.playback_ref || "") || String(fallbackUrl || "");
}

/** DrmProvider simulator: no protection at all. */
export function drmInfo() {
  return { scheme: "none", is_simulated: true };
}

/* ------------------------------ the rules ------------------------------- */

/** The catalogue view a playback check needs for one title. */
export async function loadPlayableTitle(repo, { titleId, profile, country, plan_tier, now }) {
  const title = await repo.getTitle(titleId);
  if (!title || title.deleted_at) throw notFound("not_found");
  const [windows, ratings] = await Promise.all([
    repo.listLicenceWindows(titleId),
    repo.listRatings(),
  ]);
  const rating = (ratings ?? []).find((row) => row.id === title.maturity_rating_id);
  const decorated = { ...title, maturity_min_age: num(rating?.min_age, 18) };
  const context = { country, plan_tier, profile, ratings, now };
  return { title: decorated, windows, context, rating };
}

/**
 * The play decision, in the order the prompt fixes: upcoming → visible →
 * plan. Each failure carries its own code so the player can say why.
 */
export function decidePlay({ title, windows, context }) {
  if (isTitleUpcoming(title, windows, context)) {
    throw forbidden("upcoming", { release_date: title.publish_at ?? "" });
  }
  const verdict = visibleToProfile(title, windows, context);
  if (!verdict.visible) throw notFound(verdict.reason || "not_found");
  if (verdict.locked) throw forbidden("plan");
  return true;
}

/** A device plays only while it is active on this account. */
export function decideDevice(device) {
  if (!device) throw forbidden("device");
  if (String(device.status ?? "active") !== "active") throw forbidden("device");
  return true;
}

/**
 * Concurrent streams. Every live session of the account holds a slot — other
 * tabs of this same browser included. A new stream never ends another one
 * silently: the caller is handed the sessions to offer "Stop playback there".
 */
export function decideStreamSlot(sessions, { maxStreams, timeoutSec, now }) {
  const live = liveSessions(sessions, timeoutSec, now);
  const limit = Math.max(1, num(maxStreams, DEFAULT_PLAYBACK_SETTINGS.max_streams_default));
  if (live.length >= limit) {
    throw conflict("too_many_streams", {
      max_streams: limit,
      sessions: live.map((row) => ({
        session_id: row.id,
        device_id: row.device_id,
        device_name: row.device_name ?? "",
        profile_name: row.profile_name ?? "",
        title_name: row.title_name ?? "",
        started_at: row.started_at ?? "",
        last_heartbeat_at: row.last_heartbeat_at ?? "",
      })),
    });
  }
  return live;
}

/** Next playable episode after the current one, in this profile's language. */
export function nextEpisodeOf(episodes, currentEpisodeId) {
  if (!currentEpisodeId) return null;
  const ordered = [...(episodes ?? [])].sort((left, right) => {
    const seasonDiff = num(left.season_number) - num(right.season_number);
    return seasonDiff !== 0 ? seasonDiff : num(left.episode_number) - num(right.episode_number);
  });
  const index = ordered.findIndex((row) => row.id === currentEpisodeId);
  if (index < 0) return null;
  return ordered[index + 1] ?? null;
}

/** Episode 1 of the first season, for a series started from its detail page. */
export function firstEpisodeOf(episodes) {
  const ordered = [...(episodes ?? [])].sort((left, right) => {
    const seasonDiff = num(left.season_number) - num(right.season_number);
    return seasonDiff !== 0 ? seasonDiff : num(left.episode_number) - num(right.episode_number);
  });
  return ordered[0] ?? null;
}

/** An episode is playable once published and released. */
export function episodeReleased(episode, now) {
  if (!episode || episode.status !== "published") return false;
  const release = toMs(episode.release_at);
  return !Number.isFinite(release) || release <= (toMs(now) || Date.now());
}

/** A resume point only makes sense from 30 s in and before completion. */
export function resumePosition(progress, thresholdPct) {
  const position = num(progress?.position_sec, 0);
  const percent = num(progress?.percent_watched, 0);
  if (progress?.is_completed) return 0;
  if (position < 30) return 0;
  if (percent >= num(thresholdPct, 90)) return 0;
  return Math.round(position);
}

/** Subtitle and audio menus for one asset. */
export function trackLists(subtitles, audioTracks) {
  return {
    subtitles: (subtitles ?? [])
      .filter((row) => row.status !== "failed" && row.file_url)
      .map((row) => ({
        id: row.id,
        language_code: row.language_code,
        kind: row.kind ?? "subtitles",
        url: row.file_url,
        is_default: row.is_default === true,
      })),
    audio_tracks: (audioTracks ?? []).map((row) => ({
      id: row.id,
      language_code: row.language_code,
      kind: row.kind ?? "main",
      label: row.label ?? row.language_code,
      is_default: row.is_default === true,
      provider_track_ref: row.provider_track_ref ?? "",
    })),
  };
}

/** A licence covers the territory at this instant — used by reminders. */
export function windowCoversCountry(windows, country, atMs) {
  return (windows ?? []).some((row) => {
    const start = toMs(row.start_at);
    const end = toMs(row.end_at);
    if (!Number.isFinite(start) || !Number.isFinite(end)) return false;
    if (atMs < start || atMs > end) return false;
    return targetsCountry(row.territories, country);
  });
}

export function requireSessionInput(input) {
  const sessionId = String(input?.session_id ?? "").trim();
  if (!sessionId) throw validation("Which playback session?");
  return sessionId;
}

/** A session the signed-in user owns, through its profile's account. */
export async function resolveOwnedSession(repo, user, sessionId) {
  const session = await repo.getSession(requireSessionInput({ session_id: sessionId }));
  if (!session) throw notFound("session_not_found");
  const profile = await repo.getProfile(session.profile_id);
  const account = profile ? await repo.getAccount(profile.account_id) : null;
  if (!account || account.owner_user_id !== user?.id) throw forbidden("not_yours");
  return { session, profile, account };
}

/** A revoked or finished session stops the player. */
export function assertSessionWritable(session) {
  if (String(session?.status ?? "") !== "active") throw forbidden("session_ended");
  return true;
}

/** Writes PlaybackProgress for the session's title + episode. */
export async function saveProgress(repo, { session, profileId, deviceId, position, duration, thresholdPct, at }) {
  const state = progressState({ position_sec: position, duration_sec: duration, threshold_pct: thresholdPct });
  const episodeId = String(session.episode_id ?? "");
  const existing = await repo.findProgress(profileId, session.title_id, episodeId);

  // A sample carrying neither a position nor a duration means the caller had no
  // idea where playback was (the page closed, the media element was already
  // gone). Never wipe a real heartbeat with such a blank sample.
  if (!num(position, 0) && !num(duration, 0)) {
    return existing
      ? {
          position_sec: num(existing.position_sec, 0),
          duration_sec: num(existing.duration_sec, 0),
          percent_watched: num(existing.percent_watched, 0),
          is_completed: Boolean(existing.is_completed),
        }
      : state;
  }

  const patch = {
    ...state,
    is_hidden_from_history: false,
    last_watched_at: at,
    device_id: deviceId ?? "",
  };
  if (existing) await repo.updateProgress(existing.id, patch);
  else {
    await repo.createProgress({
      profile_id: profileId,
      title_id: session.title_id,
      episode_id: episodeId,
      ...patch,
    });
  }
  return state;
}

/* ============================== REPOSITORY (Base44) ===================== */

export function createPlaybackRepository(base44) {
  const db = base44.asServiceRole.entities;
  const sessions = db.PlaybackSession;
  const progress = db.PlaybackProgress;
  const errors = db.PlaybackErrorLog;
  const watchlist = db.WatchlistItem;
  const ratings = db.Rating;
  const reminders = db.Reminder;
  const notifications = db.Notification;
  const titles = db.Title;
  const windows = db.LicenceWindow;
  const maturity = db.MaturityRating;
  const profiles = db.Profile;
  const accounts = db.Account;
  const devices = db.Device;
  const episodes = db.Episode;
  const seasons = db.Season;
  const artworks = db.Artwork;
  const videoAssets = db.VideoAsset;
  const subtitles = db.SubtitleTrack;
  const audioTracks = db.AudioTrack;
  const genres = db.Genre;
  const titleGenres = db.TitleGenre;
  const titleTags = db.TitleTag;
  const tags = db.Tag;
  const settings = db.SystemSetting;
  const messages = db.OutboundMessage;
  const audit = db.AuditLog;

  return {
    /* catalogue */
    getTitle: (id) => titles.get(id).catch(() => null),
    async listTitlesByIds(ids) {
      const unique = [...new Set((ids ?? []).filter(Boolean))];
      if (!unique.length) return [];
      return titles.filter({ id: { $in: unique } }, "-publish_at", unique.length);
    },
    listLicenceWindows: (titleId) => windows.filter({ title_id: titleId }, "start_at", 200),
    async listLicenceWindowsByTitleIds(ids) {
      const unique = [...new Set((ids ?? []).filter(Boolean))];
      if (!unique.length) return [];
      return windows.filter({ title_id: { $in: unique } }, "start_at", 2000);
    },
    listRatings: () => maturity.filter({}, "min_age", 50),
    listEpisodes: (titleId) => episodes.filter({ title_id: titleId }, "episode_number", 500),
    async listEpisodesByTitleIds(ids) {
      const unique = [...new Set((ids ?? []).filter(Boolean))];
      if (!unique.length) return [];
      return episodes.filter({ title_id: { $in: unique } }, "episode_number", 2000);
    },
    getEpisode: (id) => episodes.get(id).catch(() => null),
    async listPublishedEpisodes(limit = 1000) {
      return episodes.filter({ status: "published" }, "-release_at", limit);
    },
    listSeasons: (titleId) => seasons.filter({ title_id: titleId }, "season_number", 100),
    async listSeasonsByTitleIds(ids) {
      const unique = [...new Set((ids ?? []).filter(Boolean))];
      if (!unique.length) return [];
      return seasons.filter({ title_id: { $in: unique } }, "season_number", 500);
    },
    listAllProfiles: () => profiles.filter({}, "created_date", 500),
    listAllAccounts: () => accounts.filter({}, "created_date", 500),
    getUser: (id) => db.User.get(id).catch(() => null),
    listAllProgress: () => progress.filter({}, "-last_watched_at", 1000),
    listAllWatchlist: () => watchlist.filter({}, "-created_date", 1000),
    listGenres: () => genres.filter({}, "sort_order", 300),
    listTitleGenresByTitleIds(ids) {
      const unique = [...new Set((ids ?? []).filter(Boolean))];
      if (!unique.length) return Promise.resolve([]);
      return titleGenres.filter({ title_id: { $in: unique } }, "-created_date", 2000);
    },
    listTitleGenresByGenre(genreId) {
      return titleGenres.filter({ genre_id: genreId }, "-created_date", 1000);
    },
    listTitleTagsByTitleIds(ids) {
      const unique = [...new Set((ids ?? []).filter(Boolean))];
      if (!unique.length) return Promise.resolve([]);
      return titleTags.filter({ title_id: { $in: unique } }, "-created_date", 2000);
    },
    listTags: () => tags.filter({}, "name", 300),
    listArtworks(ownerType, ownerIds) {
      const unique = [...new Set((ownerIds ?? []).filter(Boolean))];
      if (!unique.length) return Promise.resolve([]);
      return artworks.filter(
        { owner_type: ownerType, owner_id: { $in: unique } },
        "-created_date",
        2000,
      );
    },
    listVideoAssets(ownerType, ownerId) {
      return videoAssets.filter({ owner_type: ownerType, owner_id: ownerId }, "-created_date", 50);
    },
    listSubtitleTracks: (assetId) => subtitles.filter({ video_asset_id: assetId }, "language_code", 50),
    listAudioTracks: (assetId) => audioTracks.filter({ video_asset_id: assetId }, "language_code", 50),

    /* account, profile, device */
    getProfile: (id) => profiles.get(id).catch(() => null),
    getAccount: (id) => accounts.get(id).catch(() => null),
    /**
     * A device belongs to ONE account. The same browser is registered once per
     * account it signs into, so this lookup is always account scoped — keyed on
     * device_key alone it would hand back another account's row.
     */
    getDevice: (id) => devices.get(id).catch(() => null),
    findDevice: (accountId, key) =>
      devices
        .filter({ account_id: accountId, device_key: key }, "-created_date", 1)
        .then((rows) => rows[0] ?? null),
    findDeviceByFingerprint: (accountId, match) =>
      devices
        .filter({ account_id: accountId, device_type: match.device_type, platform: match.platform }, "-last_seen_at", 10)
        .then((rows) => rows.find((row) => row.status !== "revoked") ?? null),
    createDevice: (data) => devices.create(data),
    updateDevice: (id, patch) => devices.update(id, patch),
    deleteDevice: (id) => devices.delete(id),
    listDevices: (accountId) => devices.filter({ account_id: accountId }, "-created_date", 50),
    findAccountByOwner: (userId) => accounts.filter({ owner_user_id: userId }, "-created_date", 1).then((rows) => rows[0] ?? null),
    async listProfilesByIds(ids) {
      const unique = [...new Set((ids ?? []).filter(Boolean))];
      if (!unique.length) return [];
      return profiles.filter({ id: { $in: unique } }, "name", unique.length);
    },

    /* sessions */
    listSessionsByAccount: (accountId) => sessions.filter({ account_id: accountId }, "-created_date", 50),
    getSession: (id) => sessions.get(id).catch(() => null),
    createSession: (data) => sessions.create(data),
    updateSession: (id, patch) => sessions.update(id, patch),
    async listStaleSessions(cutoffIso) {
      return sessions.filter({ status: "active", last_heartbeat_at: { $lt: cutoffIso } }, "last_heartbeat_at", 200);
    },

    /* progress */
    listProgressByProfile: (profileId) => progress.filter({ profile_id: profileId }, "-last_watched_at", 500),
    async findProgress(profileId, titleId, episodeId) {
      const rows = await progress.filter({ profile_id: profileId, title_id: titleId }, "-last_watched_at", 20);
      return rows.find((row) => String(row.episode_id ?? "") === String(episodeId ?? "")) ?? null;
    },
    createProgress: (data) => progress.create(data),
    updateProgress: (id, patch) => progress.update(id, patch),
    async updateProgressMany(query, patch) {
      return progress.updateMany(query, { $set: patch });
    },

    /* watchlist, ratings, reminders, notifications */
    listWatchlist: (profileId) => watchlist.filter({ profile_id: profileId }, "-created_date", 300),
    async findWatchlistItem(profileId, titleId) {
      const rows = await watchlist.filter({ profile_id: profileId, title_id: titleId }, "-created_date", 5);
      return rows[0] ?? null;
    },
    createWatchlistItem: (data) => watchlist.create(data),
    deleteWatchlistItem: (id) => watchlist.delete(id),
    listRatingsByProfile: (profileId) => ratings.filter({ profile_id: profileId }, "-created_date", 500),
    async findRating(profileId, titleId) {
      const rows = await ratings.filter({ profile_id: profileId, title_id: titleId }, "-created_date", 5);
      return rows[0] ?? null;
    },
    createRating: (data) => ratings.create(data),
    updateRating: (id, patch) => ratings.update(id, patch),
    deleteRating: (id) => ratings.delete(id),
    listReminders: (profileId) => reminders.filter({ profile_id: profileId }, "-created_date", 200),
    async findReminder(profileId, titleId) {
      const rows = await reminders.filter({ profile_id: profileId, title_id: titleId }, "-created_date", 5);
      return rows[0] ?? null;
    },
    listPendingReminders: () => reminders.filter({ notified_at: { $exists: false } }, "created_date", 500),
    createReminder: (data) => reminders.create(data),
    updateReminder: (id, patch) => reminders.update(id, patch),
    deleteReminder: (id) => reminders.delete(id),
    listAllReminders: () => reminders.filter({}, "-created_date", 500),
    listNotifications: (userId) => notifications.filter({ user_id: userId }, "-created_date", 30),
    async countUnread(userId) {
      const rows = await notifications.filter({ user_id: userId, read_at: { $exists: false } }, "-created_date", 100);
      return rows.length;
    },
    getNotification: (id) => notifications.get(id).catch(() => null),
    createNotification: (data) => notifications.create(data),
    updateNotification: (id, patch) => notifications.update(id, patch),
    async markAllRead(userId) {
      return notifications.updateMany({ user_id: userId, read_at: { $exists: false } }, { $set: { read_at: new Date().toISOString() } });
    },
    async findNotificationByCampaign(userId, campaignId) {
      const rows = await notifications.filter({ user_id: userId, campaign_id: campaignId }, "-created_date", 1);
      return rows[0] ?? null;
    },

    /* errors, messages, settings, audit */
    createPlaybackError: (data) => errors.create(data),
    listPlaybackErrors: (limit = 50) => errors.filter({}, "-occurred_at", limit),
    createMessage: (data) => messages.create(data),
    getSetting(key) {
      return settings.filter({ key }, "-created_date", 1).then((rows) => rows[0] ?? null);
    },
    async listPlaybackSettings(keys) {
      return settings.filter({ key: { $in: keys } }, "key", 50);
    },
    createAudit: (row) => audit.create(row),
  };
}

export default createPlaybackRepository;