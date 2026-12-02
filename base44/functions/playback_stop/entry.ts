import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import {
  createPlaybackRepository,
  mergePlaybackSettings,
  num,
  PLAYBACK_SETTING_KEYS,
  resolveOwnedSession,
  saveProgress,
} from "../../shared/playback.ts";

/**
 * playback_stop — the visitor left the player: save the last position and end
 * the session (the stream slot is released at once).
 *
 * Contract: POST /api/v1/playback/sessions/{id}/stop
 * Permission: signed_in (own session)
 */

// ===== LOGIC (portable) =====
export async function stopPlayback(repo, user, input) {
  const { session } = await resolveOwnedSession(repo, user, input?.session_id);
  const now = new Date().toISOString();
  const settings = mergePlaybackSettings(
    await repo.listPlaybackSettings(Object.values(PLAYBACK_SETTING_KEYS)),
  );

  // A revoked session still saves its last position; only the status changes.
  const state = await saveProgress(repo, {
    session,
    profileId: session.profile_id,
    deviceId: session.device_id,
    position: num(input?.position_sec),
    duration: num(input?.duration_sec),
    thresholdPct: settings.completed_threshold_pct,
    at: now,
  });
  if (String(session.status) === "active") {
    await repo.updateSession(session.id, { status: "ended", ended_at: now, last_heartbeat_at: now });
  }
  return { status: "ended", ...state };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createPlaybackRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const data = await stopPlayback(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});