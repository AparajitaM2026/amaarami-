import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { conflict, failureResponse, forbidden, readBody } from "../../shared/accounts.ts";
import {
  createPlaybackRepository,
  assertSessionWritable,
  liveSessions,
  mergePlaybackSettings,
  num,
  PLAYBACK_SETTING_KEYS,
  resolveOwnedSession,
  saveProgress,
} from "../../shared/playback.ts";
import { createEntitlementReader } from "../../shared/entitlements.ts";

/**
 * playback_heartbeat — the player reports its position every
 * playback.progress_save_interval_sec, and on every timeupdate so a hidden tab
 * keeps its slot. A revoked or ended session answers forbidden; a session the
 * sweeper merely expired is taken back silently while a slot is free.
 *
 * Contract: POST /api/v1/playback/sessions/{id}/heartbeat
 * Permission: signed_in (own session)
 */

// ===== LOGIC (portable) =====
export async function heartbeat(repo, user, input) {
  const { session } = await resolveOwnedSession(repo, user, input?.session_id);

  // An expired session was not ended by anyone: if the plan still has a free
  // slot (the stream it competed with is gone) the tab simply carries on.
  // Every other non-active status is a real end and stops the player.
  let current = session;
  if (String(session.status) === "expired") {
    const settings = mergePlaybackSettings(
      await repo.listPlaybackSettings(Object.values(PLAYBACK_SETTING_KEYS)),
    );
    const entitlement = await repo.entitlementForAccount(session.account_id);
    const limit = Math.max(1, num(entitlement.max_streams, 1));
    const others = liveSessions(
      (await repo.listSessionsByAccount(session.account_id)).filter(
        (row) => row.id !== session.id,
      ),
      settings.session_timeout_sec,
    );
    if (others.length >= limit) {
      throw conflict("too_many_streams", { max_streams: limit, sessions: [] });
    }
    await repo.updateSession(session.id, { status: "active", ended_at: "" });
    current = { ...session, status: "active", ended_at: "" };
  } else {
    assertSessionWritable(current);
  }

  // A device revoked from another browser stops the stream playing on it: the
  // session ends here, so the player stops with "Playback was stopped on this
  // device." instead of running on unwatched.
  const device = current.device_id ? await repo.getDevice(current.device_id) : null;
  if (device && String(device.status ?? "active") !== "active") {
    await repo.updateSession(current.id, { status: "ended", ended_at: new Date().toISOString() });
    throw forbidden("session_ended");
  }

  const now = new Date().toISOString();
  const settings = mergePlaybackSettings(
    await repo.listPlaybackSettings(Object.values(PLAYBACK_SETTING_KEYS)),
  );
  const state = await saveProgress(repo, {
    session: current,
    profileId: current.profile_id,
    deviceId: current.device_id,
    position: num(input?.position_sec),
    duration: num(input?.duration_sec),
    thresholdPct: settings.completed_threshold_pct,
    at: now,
  });
  await repo.updateSession(current.id, { last_heartbeat_at: now });
  return { status: "active", session_id: current.id, ...state };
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
    const data = await heartbeat(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});