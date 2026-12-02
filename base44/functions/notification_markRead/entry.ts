import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody, forbidden, notFound, validation } from "../../shared/accounts.ts";
import { createPlaybackRepository } from "../../shared/playback.ts";

/**
 * notification_markRead — one notification, and only the caller's own.
 *
 * Contract: POST /api/v1/me/notifications/{id}/read
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function markNotificationRead(repo, user, input) {
  if (!user?.id) throw forbidden("Sign in to continue.");
  const id = String(input?.id ?? "").trim();
  if (!id) throw validation("Which notification?");
  const row = await repo.getNotification(id);
  if (!row || row.user_id !== user.id) throw notFound("not_found");
  if (!row.read_at) await repo.updateNotification(id, { read_at: new Date().toISOString() });
  return { id, read: true };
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
    return Response.json({ ok: true, data: await markNotificationRead(createRepository(base44), user, body) });
  } catch (error) {
    return failureResponse(error);
  }
});