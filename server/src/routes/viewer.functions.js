import crypto from "crypto";
import { prisma } from "../lib/prisma.js";
import { adminStore } from "../lib/adminStore.js";
import { isAuthorizedSuperAdmin } from "../lib/auth.js";
import { FREE_ACCESS } from "../lib/access.js";
import { signStoredVideoUrl } from "../lib/r2.js";
import { titleFilter } from "../lib/maturity.js";
import { countView } from "../lib/viewStats.js";

/**
 * What a viewer does with the catalogue: play, resume, My List, thumbs,
 * history, reminders and the bell. `payload.profile_id` is always the caller's
 * own profile by the time it gets here (see lib/functionAccess.js), and is
 * missing for someone watching without an account — nothing personal is kept
 * for them.
 */

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const RESUME_FROM_SEC = 5;
const COMPLETED_AT = 0.95;
const MAX_BEAT_SEC = 120;

const playbackSessions = new Map();
setInterval(() => {
  const oldest = Date.now() - SESSION_TTL_MS;
  for (const [id, session] of playbackSessions) if (session.seen_at < oldest) playbackSessions.delete(id);
}, 60 * 60 * 1000).unref();

const ok = (reply, data) => reply.send({ ok: true, data });
const fail = (reply, status, code, message) => reply.status(status).send({ ok: false, error: { code, message } });

/** A keyed JSON object in the admin store (its collections default to arrays). */
function storeMap(name) {
  const value = adminStore.get(name);
  return value && !Array.isArray(value) ? value : {};
}

function localized(title, lang = "en") {
  const code = String(lang || "en").toLowerCase().split("-")[0];
  const rows = title.localizations || [];
  return rows.find((row) => row.language_code === code) || rows.find((row) => row.language_code === "en") || rows[0];
}

const titleCard = (title, lang) => {
  const name = localized(title, lang)?.title || title.original_title;
  return {
    id: title.id,
    title_id: title.id,
    slug: title.slug,
    name,
    title: name,
    original_title: title.original_title,
    type: title.type,
    year: title.release_year,
    release_year: title.release_year,
    maturity_code: title.maturity_rating_id || "U/A 7+",
    poster_url: title.poster_artwork_url || "",
    backdrop_url: title.hero_artwork_url || title.poster_artwork_url || "",
    landscape_url: title.hero_artwork_url || title.poster_artwork_url || "",
    is_locked: false,
  };
};

const percentOf = (row, runtimeMin) => {
  const total = row.duration_sec || (runtimeMin || 0) * 60;
  return total > 0 ? Math.min(100, Math.round((row.position_sec / total) * 100)) : 0;
};

/**
 * The unique key includes a nullable episode_id, which Prisma cannot upsert on,
 * so the row is looked up first.
 */
async function saveProgress({ profileId, titleId, episodeId = null, position, duration }) {
  const position_sec = Math.max(0, Math.floor(Number(position) || 0));
  const duration_sec = Math.max(0, Math.floor(Number(duration) || 0));
  if (!profileId || !titleId || position_sec <= RESUME_FROM_SEC) return;
  const data = {
    position_sec,
    ...(duration_sec ? { duration_sec } : {}),
    completed: duration_sec > 0 && position_sec >= duration_sec * COMPLETED_AT,
  };
  const key = { profile_id: profileId, title_id: titleId, episode_id: episodeId || null };
  const existing = await prisma.playbackProgress.findFirst({ where: key, select: { id: true } });
  if (existing) await prisma.playbackProgress.update({ where: { id: existing.id }, data });
  else await prisma.playbackProgress.create({ data: { ...key, ...data } });
}

async function savedPosition(profileId, titleId, episodeId) {
  if (!profileId) return 0;
  const row = await prisma.playbackProgress.findFirst({
    where: { profile_id: profileId, title_id: titleId, episode_id: episodeId || null },
  });
  if (row) return row.completed ? 0 : row.position_sec;
  // Positions saved before they moved to the database.
  return episodeId ? 0 : storeMap("guest_playback")[`${profileId}_${titleId}`]?.position_sec || 0;
}

async function findTitle(reference) {
  const ref = String(reference || "");
  if (!ref) return null;
  const id = ref.match(UUID)?.[0];
  return prisma.title.findFirst({
    where: id ? { OR: [{ id }, { slug: ref }] } : { slug: ref },
    include: { localizations: true },
  });
}

/** The chosen episode (or the first one) and the one after it. */
async function findEpisodes(title, requestedId) {
  const seasons = await prisma.season.findMany({
    where: { title_id: title.id },
    orderBy: { season_number: "asc" },
    include: { episodes: { orderBy: { episode_number: "asc" } } },
  });
  const all = seasons.flatMap((season) =>
    season.episodes.map((episode) => ({ ...episode, season_number: season.season_number })),
  );
  const index = Math.max(0, all.findIndex((episode) => episode.id === requestedId));
  return { episode: all[index] || null, next: all[index + 1] || null };
}

async function playbackStart(payload, request, reply) {
  const isStaff = request.user ? await isAuthorizedSuperAdmin(request.user) : false;

  if (!FREE_ACCESS && !isStaff) {
    if (!request.user) return fail(reply, 401, "unauthenticated", "Please sign in to watch.");
    const entitled = await prisma.subscription.findFirst({
      where: { status: { in: ["active", "trialing"] }, account: { users: { some: { id: request.user.id } } } },
      select: { id: true },
    });
    if (!entitled) return fail(reply, 403, "subscription_required", "Choose a plan to start watching.");
  }

  const reference = payload.video_ref || payload.title_id || payload.slug || payload.id;
  const title = await findTitle(reference);
  if (!title) return fail(reply, 404, "not_found", "not_found");
  if (title.status !== "published" && !isStaff) return fail(reply, 404, "not_found", "not_published");
  const allowed = await titleFilter(payload.profile_id);
  if (!allowed(title)) return fail(reply, 403, "forbidden", "This film is not available on this profile.");

  let episode = null;
  let next = null;
  if (title.type === "series") {
    // Older links carry the episode inside the reference.
    const inReference = String(reference).match(/_ep_([0-9a-f-]{36})/i)?.[1];
    ({ episode, next } = await findEpisodes(title, payload.episode_id || inReference));
  }

  const assetId = title.type === "series" ? episode?.video_asset_id : title.video_asset_id;
  const asset = assetId ? await prisma.videoAsset.findUnique({ where: { id: assetId } }) : null;
  if (!asset?.playback_url) return fail(reply, 404, "not_found", "not_published");

  const position = await savedPosition(payload.profile_id, title.id, episode?.id);
  const duration =
    asset.duration_sec || ((title.type === "series" ? episode?.runtime_min : title.runtime_min) || 0) * 60;
  // Hand the player a link that expires, never the permanent file address.
  const url = await signStoredVideoUrl(asset.playback_url);

  const sessionId = `session_${crypto.randomUUID()}`;
  playbackSessions.set(sessionId, {
    profile_id: payload.profile_id || null,
    title_id: title.id,
    title_name: title.original_title,
    episode_id: episode?.id || null,
    duration_sec: duration,
    position_sec: position,
    account_id: request.user?.account_id || null,
    started_at: new Date().toISOString(),
    seen_at: Date.now(),
  });
  countView("title", title.id, { plays: 1 });

  const name = localized(title, payload.lang)?.title || title.original_title;
  return ok(reply, {
    session_id: sessionId,
    playback_url: url,
    stream_url: url,
    format: asset.playback_url.includes(".m3u8") ? "hls" : "mp4",
    provider: asset.provider,
    player_version: "2.4.0",
    is_simulated: false,
    resume_position_sec: position,
    start_position_sec: position,
    duration_sec: duration,
    title: { title_id: title.id, id: title.id, slug: title.slug, name, type: title.type },
    episode: episode ? { id: episode.id, number: episode.episode_number, name: episode.title } : null,
    next_episode: next?.video_asset_id
      ? { episode_id: next.id, number: next.episode_number, name: next.title }
      : null,
    subtitles: [],
    audio_tracks: [],
    drm: null,
  });
}

/** Saves the position of a running session. Its owner was fixed when it started. */
async function keepPosition(payload) {
  const session = playbackSessions.get(payload.session_id);
  if (!session) return null;
  const now = Date.now();
  // Never more than the time that really passed: a seek is not watching.
  const elapsed = Math.min(MAX_BEAT_SEC, (now - session.seen_at) / 1000);
  session.seen_at = now;
  if (session.channel_id) {
    countView("channel", session.channel_id, { seconds: Math.round(elapsed) });
    return session;
  }
  const position = Number(payload.position_sec) || 0;
  countView("title", session.title_id, {
    seconds: Math.round(Math.min(elapsed, Math.max(0, position - (session.position_sec || 0)))),
  });
  session.position_sec = position;
  await saveProgress({
    profileId: session.profile_id,
    titleId: session.title_id,
    episodeId: session.episode_id,
    position: payload.position_sec,
    duration: payload.duration_sec || session.duration_sec,
  }).catch((err) => console.warn("[Playback] Position not saved:", err.message));
  return session;
}

/** Starts counting one viewer of a live channel. → the session id */
export function startLiveSession(channel, user) {
  const id = `live_${crypto.randomUUID()}`;
  playbackSessions.set(id, {
    channel_id: channel.id,
    title_name: channel.name,
    account_id: user?.account_id || null,
    started_at: new Date().toISOString(),
    seen_at: Date.now(),
  });
  countView("channel", channel.id, { plays: 1 });
  return id;
}

/** Who is watching right now, for the admin dashboard. */
export function activePlaybackSessions() {
  const cutoff = Date.now() - 2 * 60 * 1000;
  return [...playbackSessions.entries()]
    .filter(([, session]) => session.seen_at >= cutoff)
    .map(([id, session]) => ({ id, ...session }));
}

export function endPlaybackSession(id) {
  return playbackSessions.delete(id);
}

async function historyRows(profileId, lang) {
  const rows = await prisma.playbackProgress.findMany({
    where: { profile_id: profileId, title: { status: "published" } },
    include: { title: { include: { localizations: true } }, episode: { include: { season_ref: true } } },
    orderBy: { updated_at: "desc" },
    take: 100,
  });
  return rows.map((row) => ({
    ...titleCard(row.title, lang),
    id: row.id,
    episode_id: row.episode_id || "",
    episode_name: row.episode?.title || "",
    episode_label: row.episode ? `S${row.episode.season_ref?.season_number || 1} E${row.episode.episode_number}` : "",
    position_sec: row.position_sec,
    duration_sec: row.duration_sec,
    percent_watched: percentOf(row, row.title.runtime_min),
    is_completed: row.completed,
    last_watched_at: row.updated_at,
  }));
}

/** One profile's object inside a stored map; `change` edits it and saves. */
function editProfileMap(name, profileId, change) {
  const map = storeMap(name);
  const own = { ...(map[profileId] || {}) };
  const result = change(own);
  adminStore.set(name, { ...map, [profileId]: own });
  return result;
}

/** The clips one profile likes, as { short_id: true }. */
export const likedShorts = (profileId) => (profileId && storeMap("short_likes")[profileId]) || {};

const NEEDS_PROFILE = new Set([
  "history_hide",
  "history_hideAll",
  "playback_progress",
  "rating_set",
  "reminder_toggle",
  "shorts_like",
  "watchlist_toggle",
]);
const EMPTY_WITHOUT_PROFILE = new Set([
  "continueWatching_list",
  "history_list",
  "rating_get",
  "recommendations_becauseYouWatched",
  "reminders_list",
  "watchlist_list",
]);
const PREFERENCE_KEYS = ["new_releases", "product_updates", "marketing"];

/** Resolves to true when the function was one of ours and has been answered. */
export async function handleViewerFunction(functionName, payload, request, reply) {
  const profileId = payload.profile_id;
  if (!profileId && NEEDS_PROFILE.has(functionName)) {
    reply.status(409).send({
      ok: false,
      error: { code: "conflict", message: "Choose a profile first.", details: { reason: "profile_required" } },
    });
    return true;
  }
  if (!profileId && EMPTY_WITHOUT_PROFILE.has(functionName)) {
    ok(reply, { items: [], total: 0 });
    return true;
  }

  switch (functionName) {
    case "playback_start":
      await playbackStart(payload, request, reply);
      return true;

    case "playback_heartbeat": {
      await keepPosition(payload);
      ok(reply, { session_id: payload.session_id, status: "active", position_sec: Number(payload.position_sec) || 0 });
      return true;
    }

    case "playback_stop": {
      await keepPosition(payload);
      playbackSessions.delete(payload.session_id);
      ok(reply, { session_id: payload.session_id, status: "ended" });
      return true;
    }

    case "playback_progress": {
      await saveProgress({
        profileId,
        titleId: payload.title_id,
        episodeId: payload.episode_id,
        position: payload.position_sec,
        duration: payload.duration_sec,
      });
      ok(reply, { ok: true });
      return true;
    }

    case "playback_reportError": {
      const session = playbackSessions.get(payload.session_id);
      const clean = (value, max) => String(value ?? "").slice(0, max);
      const entry = {
        id: crypto.randomUUID(),
        title_id: session?.title_id || null,
        title_name: session?.title_name || "",
        error_code: clean(payload.error_code, 60),
        message: clean(payload.message, 300),
        browser: clean(payload.browser, 200),
        created_at: new Date().toISOString(),
      };
      // Only for a session this server started, so the list cannot be flooded.
      if (session && (session.errors = (session.errors || 0) + 1) <= 5) {
        adminStore.set("playback_errors", [entry, ...adminStore.get("playback_errors")].slice(0, 500));
      }
      ok(reply, { reported: Boolean(session) });
      return true;
    }

    case "playback_endOtherSession":
      ok(reply, { ok: true });
      return true;

    case "watchlist_list": {
      const rows = await prisma.watchlistItem.findMany({
        where: { profile_id: profileId, title: { status: "published" } },
        include: { title: { include: { localizations: true } } },
        orderBy: { created_at: "desc" },
      });
      ok(reply, { items: rows.map((row) => titleCard(row.title, payload.lang)), total: rows.length });
      return true;
    }

    case "watchlist_toggle": {
      const title = await findTitle(payload.title_id);
      if (!title) {
        fail(reply, 404, "not_found", "Title not found.");
        return true;
      }
      const key = { profile_id: profileId, title_id: title.id };
      const removed = await prisma.watchlistItem.deleteMany({ where: key });
      if (!removed.count) await prisma.watchlistItem.create({ data: key });
      ok(reply, { in_watchlist: !removed.count });
      return true;
    }

    case "history_list": {
      const items = await historyRows(profileId, payload.lang);
      ok(reply, { items, total: items.length });
      return true;
    }

    case "continueWatching_list": {
      const items = (await historyRows(profileId, payload.lang)).filter(
        (row) => !row.is_completed && row.position_sec >= 30,
      );
      ok(reply, { items, total: items.length });
      return true;
    }

    case "history_hide":
    case "history_hideAll": {
      const all = functionName === "history_hideAll";
      const where = { profile_id: profileId };
      if (!all) {
        where.title_id = String(payload.title_id || "");
        where.episode_id = payload.episode_id || null;
      }
      const removed = await prisma.playbackProgress.deleteMany({ where });
      const map = storeMap("guest_playback");
      const kept = Object.fromEntries(
        Object.entries(map).filter(
          ([, row]) => row.profile_id !== profileId || (!all && row.title_id !== payload.title_id),
        ),
      );
      if (Object.keys(kept).length !== Object.keys(map).length) adminStore.set("guest_playback", kept);
      ok(reply, { hidden: removed.count });
      return true;
    }

    case "rating_get": {
      const items = Object.entries(storeMap("title_ratings")[profileId] || {})
        .filter(([titleId]) => !payload.title_id || titleId === payload.title_id)
        .map(([title_id, value]) => ({ title_id, value }));
      ok(reply, { items, total: items.length });
      return true;
    }

    case "rating_set": {
      const title = await findTitle(payload.title_id);
      if (!title) {
        fail(reply, 404, "not_found", "Title not found.");
        return true;
      }
      const value = ["up", "down"].includes(payload.value) ? payload.value : null;
      editProfileMap("title_ratings", profileId, (own) => {
        if (value) own[title.id] = value;
        else delete own[title.id];
      });
      ok(reply, { title_id: title.id, value });
      return true;
    }

    case "reminder_toggle": {
      const title = await findTitle(payload.title_id);
      if (!title) {
        fail(reply, 404, "not_found", "Title not found.");
        return true;
      }
      const isSet = editProfileMap("title_reminders", profileId, (own) => {
        if (own[title.id]) {
          delete own[title.id];
          return false;
        }
        own[title.id] = new Date().toISOString();
        return true;
      });
      ok(reply, { title_id: title.id, is_set: isSet });
      return true;
    }

    case "reminders_list": {
      const own = storeMap("title_reminders")[profileId] || {};
      const titles = await prisma.title.findMany({
        where: { id: { in: Object.keys(own) } },
        include: { localizations: true },
      });
      const items = titles.map((title) => ({ ...titleCard(title, payload.lang), created_at: own[title.id] }));
      ok(reply, { items, total: items.length });
      return true;
    }

    case "recommendations_becauseYouWatched":
      ok(reply, { items: [], total: 0 });
      return true;

    case "notifications_list":
    case "notifications_unreadCount":
    case "notification_markRead":
    case "notifications_markAllRead": {
      const userId = request.user.id;
      const rows = adminStore.get("notifications");
      const mine = rows.filter((row) => row.user_id === userId);
      if (functionName === "notifications_list") {
        ok(reply, { items: mine.slice(0, 30), total: mine.length });
        return true;
      }
      if (functionName === "notifications_unreadCount") {
        ok(reply, { count: mine.filter((row) => !row.read_at).length });
        return true;
      }
      const read_at = new Date().toISOString();
      const one = functionName === "notification_markRead" ? payload.id : null;
      if (mine.some((row) => !row.read_at && (!one || row.id === one))) {
        adminStore.set(
          "notifications",
          rows.map((row) =>
            row.user_id === userId && !row.read_at && (!one || row.id === one) ? { ...row, read_at } : row,
          ),
        );
      }
      ok(reply, { ok: true });
      return true;
    }

    case "notificationPreferences": {
      const map = storeMap("notification_preferences");
      let saved = map[request.user.id];
      if (payload.action === "save") {
        const preferences = Object.fromEntries(PREFERENCE_KEYS.map((key) => [key, payload[key] === true]));
        saved = { preferences, updated_at: new Date().toISOString() };
        adminStore.set("notification_preferences", { ...map, [request.user.id]: saved });
      }
      ok(reply, {
        preferences: saved?.preferences || Object.fromEntries(PREFERENCE_KEYS.map((key) => [key, false])),
        updated_at: saved?.updated_at || null,
      });
      return true;
    }

    case "shorts_event": {
      const views = new Map();
      for (const row of (Array.isArray(payload.batch) ? payload.batch : []).slice(0, 50)) {
        // One view per clip and batch, however often the clip looped.
        if (row?.event === "view_3s") views.set(String(row.short_id), 1);
      }
      await prisma.short.updateMany({
        where: { id: { in: [...views.keys()] } },
        data: { views_count: { increment: 1 } },
      });
      ok(reply, { accepted: views.size, ignored: 0 });
      return true;
    }

    case "shorts_like": {
      const shortId = String(payload.short_id || "");
      const liked = Boolean(likedShorts(profileId)[shortId]);
      const want = payload.liked === undefined ? !liked : payload.liked === true;
      if (want !== liked) {
        const changed = await prisma.short.updateMany({
          where: { id: shortId, ...(want ? {} : { likes_count: { gt: 0 } }) },
          data: { likes_count: { increment: want ? 1 : -1 } },
        });
        if (want && !changed.count) {
          fail(reply, 404, "not_found", "Clip not found.");
          return true;
        }
        editProfileMap("short_likes", profileId, (own) => {
          if (want) own[shortId] = true;
          else delete own[shortId];
        });
      }
      const short = await prisma.short.findUnique({ where: { id: shortId }, select: { likes_count: true } });
      ok(reply, { liked: want, like_count: short?.likes_count || 0 });
      return true;
    }

    default:
      return false;
  }
}
