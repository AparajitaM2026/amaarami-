import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody, validation } from "../../shared/accounts.ts";
import { createPlaybackRepository, resolveOwnedSession } from "../../shared/playback.ts";

/**
 * playback_reportError — the player logs a failure (network, stream, session)
 * for the admin Playback errors tab.
 *
 * Contract: POST /api/v1/playback/errors
 * Permission: signed_in (own session)
 */

// ===== LOGIC (portable) =====
export async function reportPlaybackError(repo, user, input) {
  const code = String(input?.error_code ?? "").trim().slice(0, 60);
  if (!code) throw validation("An error code is required.");
  const { session } = await resolveOwnedSession(repo, user, input?.session_id);
  return repo.createPlaybackError({
    playback_session_id: session.id,
    profile_id: session.profile_id,
    error_code: code,
    message: String(input?.message ?? "").slice(0, 500),
    player_version: String(input?.player_version ?? "").slice(0, 60),
    browser: String(input?.browser ?? "").slice(0, 200),
    occurred_at: new Date().toISOString(),
  });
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
    const data = await reportPlaybackError(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});