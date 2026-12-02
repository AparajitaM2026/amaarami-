import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, forbidden } from "../../shared/accounts.ts";
import { createPlaybackRepository } from "../../shared/playback.ts";

/**
 * notifications_unreadCount — the number on the bell.
 *
 * Contract: GET /api/v1/me/notifications/unread-count
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function unreadNotificationCount(repo, user) {
  if (!user?.id) throw forbidden("Sign in to continue.");
  return { count: await repo.countUnread(user.id) };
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
    return Response.json({ ok: true, data: await unreadNotificationCount(createRepository(base44), user) });
  } catch (error) {
    return failureResponse(error);
  }
});