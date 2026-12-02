import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createPlaybackRepository, resolveOwnedSession } from "../../shared/playback.ts";

/**
 * playback_endOtherSession — the "Stop playback there" option a device offers
 * when the account is already streaming on every allowed device.
 *
 * Contract: POST /api/v1/playback/sessions/{id}/revoke
 * Permission: signed_in (own account)
 */

// ===== LOGIC (portable) =====
export async function endOtherSession(repo, user, input) {
  const { session } = await resolveOwnedSession(repo, user, input?.session_id);
  const now = new Date().toISOString();
  if (String(session.status) === "active") {
    await repo.updateSession(session.id, { status: "revoked", ended_at: now });
  }
  return { session_id: session.id, status: "revoked" };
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
    const data = await endOtherSession(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});