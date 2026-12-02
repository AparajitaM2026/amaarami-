import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authenticate, failureResponse, readBody, validation } from "../../shared/accounts.ts";
import { registerDeviceLogic } from "../../shared/devices.ts";
import { createEntitlementReader } from "../../shared/entitlements.ts";
import {
  createPlaybackRepository,
  decideDevice,
  decideStreamSlot,
  mergePlaybackSettings,
  num,
  PLAYBACK_SETTING_KEYS,
} from "../../shared/playback.ts";
import { resolveOwnedProfile } from "../../shared/engagement.ts";
import {
  LIVE_HEARTBEAT_SEC,
  LIVE_SESSION_TIMEOUT_SEC,
  LiveError,
  channelView,
  createLiveRepository,
  decideLiveChannel,
  programmeAt,
  nextProgramme,
  programmeView,
  signLiveUrl,
} from "../../shared/live.ts";

/**
 * live_playbackStart — may this profile watch this channel on this device now?
 *
 * Checks in the order Part 4 fixes: signed in → account → plan tier → channel
 * and contract → country → profile → device and stream slots. Only a success
 * reveals a stream URL, and only for the channel that was entitled.
 *
 * Contract: POST /api/v1/live/playback → session + playable url
 * Permission: signed_in (entitlement enforced here)
 */

// ===== LOGIC (portable) =====
export async function startLivePlayback(
  repo,
  liveRepo,
  user,
  input,
  { secretFor = () => "", entitlementForAccount, maturityRatings = [] } = {},
) {
  if (!user?.id) {
    throw new LiveError("SIGN_IN_REQUIRED", "Sign in to watch live TV.", 401);
  }
  const profileId = String(input?.profile_id ?? "").trim();
  const slug = String(input?.slug ?? "").trim();
  if (!slug) throw validation("Which channel?");

  const { profile, account } = await resolveOwnedProfile(repo, user, profileId);

  // 2. A suspended account watches nothing.
  if (String(account.status ?? "active") === "suspended") {
    throw new LiveError("ACCOUNT_SUSPENDED", "Your account is suspended.", 403, {
      account_status: "suspended",
    });
  }

  const settings = mergePlaybackSettings(
    await repo.listPlaybackSettings(Object.values(PLAYBACK_SETTING_KEYS)),
  );

  // 3. An entitled subscription whose plan tier reaches the channel's minimum.
  const entitlement = await entitlementForAccount(account.id);
  const isStaff = String(user.user_type ?? "") === "staff" || user.role === "admin";
  let planTier = num(entitlement.tier_rank, 0);
  if (!entitlement.is_entitled) {
    if (!isStaff) {
      throw new LiveError("UPGRADE_REQUIRED", "Upgrade to watch live TV.", 402);
    }
    const assumed = await repo.getSetting("catalogue.assumed_plan_tier");
    planTier = num(assumed?.value, 3);
  }

  // 4–6. Channel live and in contract, the country allowed, the profile old enough.
  const channel = await liveRepo.getChannelBySlug(slug);
  if (!channel) {
    throw new LiveError("CHANNEL_UNAVAILABLE", "This channel is not available right now.", 404);
  }
  if (num(channel.min_plan_tier, 1) > planTier) {
    throw new LiveError("UPGRADE_REQUIRED", "Upgrade to watch this channel.", 402, {
      required_tier: num(channel.min_plan_tier, 1),
      current_tier: planTier,
    });
  }
  const environmentSetting = await liveRepo.getSetting("app.environment");
  const environment = String(environmentSetting?.value ?? "development");
  const nowMs = Date.now();
  const country = String(input?.dev_country || account.country || "").toUpperCase();
  const ratings = maturityRatings;
  decideLiveChannel({ channel, country, profile, ratings, environment, nowMs });

  // 7. A registered device, then a free stream slot — live counts as one.
  const deviceKey = String(input?.device_key ?? "").trim();
  let device = deviceKey ? await repo.findDevice(account.id, deviceKey) : null;
  if (!device || String(device.status ?? "active") !== "active") {
    device = await registerDeviceLogic(repo, user, {
      account_id: account.id,
      device_key: deviceKey,
      dev_country: input?.dev_country,
      device_type: input?.device_type,
      device_name: input?.device_name,
      platform: input?.platform,
      session_started_at: input?.session_started_at,
    });
  }
  decideDevice(device);

  const maxStreams =
    num(entitlement.max_streams) > 0 ? num(entitlement.max_streams) : settings.max_streams_default;
  const accountSessions = await repo.listSessionsByAccount(account.id);
  try {
    decideStreamSlot(accountSessions, {
      maxStreams,
      timeoutSec: settings.session_timeout_sec,
      now: nowMs,
    });
  } catch (error) {
    if (error?.code === "conflict" || error?.details?.sessions) {
      throw new LiveError(
        "STREAM_LIMIT",
        "Live TV counts toward your screen limit.",
        409,
        error.details ?? null,
      );
    }
    throw error;
  }

  // The one place a playable URL is produced. The client may ask for the backup
  // once, after the primary failed; it never sees both.
  const useBackup = Boolean(input?.use_backup) && Boolean(channel.backup_stream_url);
  const targetUrl = useBackup ? channel.backup_stream_url : channel.stream_url;
  const tokenConfig = channel.token_config ?? {};
  const signing = await signLiveUrl({
    url: targetUrl,
    tokenConfig:
      channel.stream_type === "tokenised"
        ? tokenConfig
        : { ...tokenConfig, method: "none" },
    secret: channel.stream_type === "tokenised" ? secretFor(tokenConfig.secret_name) : "",
    nowMs,
  });

  const startedAt = new Date(nowMs).toISOString();
  const now = programmeAt(await liveRepo.listProgrammes(channel.id, startedAt), nowMs);
  const next = nextProgramme(await liveRepo.listProgrammes(channel.id, startedAt), nowMs);
  const session = await repo.createSession({
    account_id: account.id,
    profile_id: profile.id,
    device_id: device.id,
    content_type: "live",
    channel_id: channel.id,
    title_id: "",
    episode_id: "",
    started_at: startedAt,
    last_heartbeat_at: startedAt,
    status: "active",
    country,
    token_ref: crypto.randomUUID(),
  });

  return {
    session_id: session?.id ?? "",
    content_type: "live",
    channel: channelView(channel, { programmes: [], atMs: nowMs }),
    now: programmeView(now),
    next: programmeView(next),
    stream: {
      url: signing.url,
      signed: signing.signed,
      expires_at: signing.expires_at,
      backup_available: Boolean(channel.backup_stream_url),
    },
    heartbeat_interval_sec: LIVE_HEARTBEAT_SEC,
    session_timeout_sec: LIVE_SESSION_TIMEOUT_SEC,
    player: "hls",
  };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await authenticate(base44);
    const body = await readBody(req);
    const repo = createPlaybackRepository(base44);
    const liveRepo = createLiveRepository(base44);
    // The secret is read here, by the NAME stored on the channel, and never
    // returned to the caller.
    const secretFor = (name) => (name ? (Deno.env.get(name) ?? "") : "");
    const data = await startLivePlayback(repo, liveRepo, user, body, {
      secretFor,
      entitlementForAccount: createEntitlementReader(base44),
      maturityRatings: await base44.asServiceRole.entities.MaturityRating.list("-min_age", 50).catch(
        () => [],
      ),
    });
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});