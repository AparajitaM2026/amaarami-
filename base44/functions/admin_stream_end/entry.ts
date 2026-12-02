import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, notFound, validation } from "../../shared/accounts.ts";
import { createPlaybackRepository } from "../../shared/playback.ts";

/**
 * admin_stream_end — support ends a stuck playback session. Audited.
 *
 * Contract: POST /api/v1/admin/playback/sessions/{id}/end
 * Permission: profiles_devices.edit
 */

// ===== LOGIC (portable) =====
export async function endAccountStream(repo, guard, user, input) {
  await guard("profiles_devices", "edit");
  const sessionId = String(input?.session_id ?? "").trim();
  if (!sessionId) throw validation("Which session?");
  const session = await repo.getSession(sessionId);
  if (!session) throw notFound("not_found");

  const now = new Date().toISOString();
  if (String(session.status) === "active") {
    await repo.updateSession(session.id, { status: "revoked", ended_at: now });
  }
  await repo.createAudit({
    actor_user_id: user?.id ?? "",
    actor_email: user?.email ?? "",
    action: "playback.revoke",
    entity_type: "PlaybackSession",
    entity_id: session.id,
    summary: "Ended an active playback session",
    metadata: { account_id: session.account_id, device_id: session.device_id },
  });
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
    const data = await endAccountStream(
      createRepository(base44),
      createPermissionGuard(base44, user),
      user,
      body,
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});