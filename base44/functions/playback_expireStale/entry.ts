import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse } from "../../shared/accounts.ts";
import {
  createPlaybackRepository,
  mergePlaybackSettings,
  num,
  PLAYBACK_SETTING_KEYS,
} from "../../shared/playback.ts";

/**
 * playback_expireStale — callable job (every 5 minutes): a session that has not
 * heartbeated for playback.session_timeout_sec stops holding its stream slot.
 *
 * Contract: POST /api/v1/internal/jobs/playback-expire
 * Permission: internal (automation)
 */

// ===== LOGIC (portable) =====
export async function expireStaleSessions(repo, now = new Date().toISOString()) {
  const settings = mergePlaybackSettings(
    await repo.listPlaybackSettings(Object.values(PLAYBACK_SETTING_KEYS)),
  );
  const timeoutMs = num(settings.session_timeout_sec) * 1000;
  const cutoff = new Date(Date.parse(now) - timeoutMs).toISOString().replace("Z", "");
  const stale = await repo.listStaleSessions(cutoff);

  for (const session of stale ?? []) {
    await repo.updateSession(session.id, { status: "expired", ended_at: now });
  }
  return { expired: (stale ?? []).length };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createPlaybackRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async () => {
  try {
    const base44 = createClientFromRequest(new Request("http://local/job"));
    return Response.json({ ok: true, data: await expireStaleSessions(createRepository(base44)) });
  } catch (error) {
    return failureResponse(error);
  }
});