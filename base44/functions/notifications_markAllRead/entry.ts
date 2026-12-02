import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody, forbidden } from "../../shared/accounts.ts";
import { createPlaybackRepository } from "../../shared/playback.ts";

/**
 * notifications_markAllRead — clear the unread badge for this user.
 *
 * Contract: POST /api/v1/me/notifications/read-all
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function markAllNotificationsRead(repo, user) {
  if (!user?.id) throw forbidden("Sign in to continue.");
  await repo.markAllRead(user.id);
  return { read: true };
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
    return Response.json({ ok: true, data: await markAllNotificationsRead(createRepository(base44), user, body) });
  } catch (error) {
    return failureResponse(error);
  }
});