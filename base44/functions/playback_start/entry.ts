import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  conflict,
  failureResponse,
  forbidden,
  readBody,
  suspendedAccount,
  validation,
  notFound,
} from "../../shared/accounts.ts";
import { registerDeviceLogic } from "../../shared/devices.ts";
import { createEntitlementReader } from "../../shared/entitlements.ts";
import {
  createPlaybackRepository,
  decideDevice,
  decidePlay,
  decideStreamSlot,
  drmInfo,
  firstEpisodeOf,
  getPlaybackUrl,
  isSessionLive,
  loadPlayableTitle,
  mergePlaybackSettings,
  num,
  PLAYBACK_SETTING_KEYS,
  PLAYER_VERSION,
  resumePosition,
  signPlaybackToken,
  toMs,
  trackLists,
} from "../../shared/playback.ts";
import { resolveOwnedProfile } from "../../shared/engagement.ts";

/**
 * playback_start — may this profile play this title on this device now?
 *
 * Checks in a fixed order, each failure with its own code:
 * device (forbidden) → upcoming (forbidden) → visibility (not_found) →
 * plan (forbidden) → concurrent streams (conflict with the other devices).
 *
 * Contract: POST /api/v1/playback/sessions → playback session + token + streams
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function startPlayback(repo, user, input, { secret }) {
  const profileId = String(input?.profile_id ?? "").trim();
  const titleId = String(input?.title_id ?? "").trim();
  if (!profileId) throw validation("Choose a profile first.");
  if (!titleId) throw validation("Which title?");

  const { profile, account } = await resolveOwnedProfile(repo, user, profileId);
  // A suspended account cannot play: suspension ends the streams it has.
  if (String(account.status ?? "active") === "suspended") {
    throw suspendedAccount("Your account is suspended");
  }
  const deviceKey = String(input?.device_key ?? "").trim();
  // Devices are identified per account: this browser may hold a row under each
  // account it signs into, so only this account's row counts. When this account
  // has none (or its row was revoked), register the browser exactly as
  // devices_registerCurrent does and carry on — never refuse a known browser
  // just because another account owns a row with the same key.
  let device = deviceKey ? await repo.findDevice(account.id, deviceKey) : null;
  if (!device || String(device.status ?? "active") !== "active") {
    try {
      device = await registerDeviceLogic(repo, user, {
        account_id: account.id,
        device_key: deviceKey,
        dev_country: input?.dev_country,
        device_type: input?.device_type,
        device_name: input?.device_name,
        platform: input?.platform,
        session_started_at: input?.session_started_at,
      });
    } catch (error) {
      // The player needs a reason code, not the registration screens' wording.
      if (error?.code === "forbidden" && error?.details?.device_key) {
        throw forbidden("device_revoked", error.details);
      }
      if (error?.code === "conflict" && error?.details?.devices) {
        throw conflict("device_limit", error.details);
      }
      throw error;
    }
  }
  decideDevice(device);

  const now = new Date().toISOString();
  const nowMs = toMs(now) || Date.now();
  const country = String(input?.dev_country || account.country || "").toUpperCase();
  const settings = mergePlaybackSettings(
    await repo.listPlaybackSettings(Object.values(PLAYBACK_SETTING_KEYS)),
  );

  // Entitlements come from the subscription: plan tier and stream slots. A
  // signed-in visitor with no entitled subscription cannot watch; staff keep
  // the settings fallback so they can preview titles.
  const entitlement = await repo.entitlementForAccount(account.id);
  const isStaff = String(user.user_type ?? "") === "staff" || user.role === "admin";
  let planTier = entitlement.tier_rank;
  let maxStreams = entitlement.max_streams;
  if (!entitlement.is_entitled) {
    if (!isStaff) throw forbidden("subscription_required");
    const tierSetting = await repo.getSetting("catalogue.assumed_plan_tier");
    planTier = num(tierSetting?.value, 3);
    maxStreams = settings.max_streams_default;
  }
  // The limit is the subscription's plan (Plan.max_streams). Only a plan row
  // with no value at all falls back to the configured default, so a subscriber
  // is never locked out by a blank field.
  maxStreams = num(maxStreams) > 0 ? num(maxStreams) : settings.max_streams_default;

  const { title, windows, context } = await loadPlayableTitle(repo, {
    titleId,
    profile,
    country,
    plan_tier: planTier,
    now,
  });
  decidePlay({ title, windows, context });

  // Episode: a series always plays an episode, starting with its first.
  const episodes = await repo.listEpisodes(titleId);
  const playable = episodes
    .filter((row) => row.status === "published")
    .filter((row) => {
      const release = toMs(row.release_at);
      return !Number.isFinite(release) || release <= nowMs;
    })
    .sort((left, right) => num(left.episode_number) - num(right.episode_number));

  let episode = null;
  if (title.type === "series") {
    const wanted = String(input?.episode_id ?? "").trim();
    episode = wanted ? playable.find((row) => row.id === wanted) : firstEpisodeOf(playable);
    if (!episode) throw notFound("not_found");
  }

  // Concurrent streams: every live session of the account holds a slot, other
  // tabs of this same browser included. The plan's own max_streams is the
  // limit; a new stream never ends another one on its own.
  const accountSessions = await repo.listSessionsByAccount(account.id);
  const liveRows = accountSessions.filter((row) =>
    isSessionLive(row, settings.session_timeout_sec, nowMs),
  );
  const [deviceRows, profileRows, titleRows] = await Promise.all([
    repo.listDevices(account.id),
    repo.listProfilesByIds(liveRows.map((row) => row.profile_id)),
    repo.listTitlesByIds(liveRows.map((row) => row.title_id)),
  ]);
  const deviceById = new Map((deviceRows ?? []).map((row) => [row.id, row]));
  const profileById = new Map((profileRows ?? []).map((row) => [row.id, row]));
  const titleById = new Map((titleRows ?? []).map((row) => [row.id, row]));
  const enriched = liveRows.map((row) => ({
    ...row,
    device_name: deviceById.get(row.device_id)?.device_name || row.device_id,
    profile_name: profileById.get(row.profile_id)?.name ?? "",
    title_name: titleById.get(row.title_id)?.original_title ?? "",
  }));

  decideStreamSlot(enriched, {
    maxStreams,
    timeoutSec: settings.session_timeout_sec,
    now: nowMs,
  });

  const signed = await signPlaybackToken({
    session_id: "pending",
    profile_id: profile.id,
    ttl_sec: settings.token_ttl_sec,
    secret,
  });

  const session = await repo.createSession({
    account_id: account.id,
    profile_id: profile.id,
    device_id: device.id,
    title_id: title.id,
    episode_id: episode?.id ?? "",
    started_at: now,
    last_heartbeat_at: now,
    ended_at: "",
    status: "active",
    country,
    token_ref: signed.token_ref,
  });

  const token = await signPlaybackToken({
    session_id: session.id,
    profile_id: profile.id,
    ttl_sec: settings.token_ttl_sec,
    secret,
  });
  await repo.updateSession(session.id, { token_ref: token.token_ref });

  // VideoProvider / DrmProvider simulators.
  const assetRows = episode
    ? await repo.listVideoAssets("episode", episode.id)
    : await repo.listVideoAssets("title", title.id);
  const asset =
    assetRows.find((row) => row.asset_role === "main" && row.status === "ready") ??
    assetRows.find((row) => row.asset_role === "main") ??
    null;
  const sampleSetting = await repo.getSetting("dev.sample_hls_url");
  const playbackUrl = getPlaybackUrl(asset, sampleSetting?.value ?? "");

  const [subtitleRows, audioRows] = asset
    ? await Promise.all([repo.listSubtitleTracks(asset.id), repo.listAudioTracks(asset.id)])
    : [[], []];
  const tracks = trackLists(subtitleRows, audioRows);

  const durationSec =
    num(asset?.duration_sec) ||
    num(episode?.runtime_min) * 60 ||
    num(title.runtime_min) * 60;

  const progress = await repo.findProgress(profile.id, title.id, episode?.id ?? "");

  const orderedEpisodes = playable.map((row) => row.id);
  const index = episode ? orderedEpisodes.indexOf(episode.id) : -1;
  const nextEpisode = index >= 0 ? playable[index + 1] ?? null : null;
  const nextArtwork = nextEpisode
    ? await repo.listArtworks("episode", [nextEpisode.id])
    : [];
  const thumbnail =
    nextArtwork.find((row) => row.artwork_type === "thumbnail")?.image_url ??
    nextArtwork.find((row) => row.artwork_type === "landscape")?.image_url ??
    "";

  return {
    session_id: session.id,
    token: token.token,
    token_expires_at: token.expires_at,
    playback_url: playbackUrl,
    provider: "simulator_hls",
    drm: drmInfo(),
    player_version: PLAYER_VERSION,
    is_simulated: true,
    title: {
      title_id: title.id,
      slug: title.slug,
      name: title.original_title,
      type: title.type,
    },
    episode: episode
      ? { episode_id: episode.id, number: num(episode.episode_number), name: episode.name }
      : null,
    subtitles: tracks.subtitles,
    audio_tracks: tracks.audio_tracks,
    resume_position_sec: resumePosition(progress, settings.completed_threshold_pct),
    intro_start_sec: num(episode?.intro_start_sec),
    intro_end_sec: num(episode?.intro_end_sec),
    credits_start_sec: num(episode?.credits_start_sec),
    duration_sec: durationSec,
    autoplay_next: profile.autoplay_next !== false,
    next_episode: nextEpisode
      ? {
          episode_id: nextEpisode.id,
          number: num(nextEpisode.episode_number),
          name: nextEpisode.name,
          thumbnail_url: thumbnail,
        }
      : null,
    settings: {
      progress_save_interval_sec: settings.progress_save_interval_sec,
      heartbeat_interval_sec: settings.heartbeat_interval_sec,
      still_watching_after_episodes: settings.still_watching_after_episodes,
      completed_threshold_pct: settings.completed_threshold_pct,
    },
  };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const repo = createPlaybackRepository(base44);
  repo.entitlementForAccount = createEntitlementReader(base44);
  return repo;
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const secret = Deno.env.get("SIMULATOR_SIGNING_SECRET") ?? "";
    const data = await startPlayback(createRepository(base44), user, body, { secret });
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});