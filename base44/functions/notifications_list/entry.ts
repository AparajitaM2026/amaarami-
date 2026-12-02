import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody, forbidden } from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";
import { createPlaybackRepository } from "../../shared/playback.ts";
import { orderNotifications } from "../../shared/engagement.ts";

/**
 * notifications_list — the latest 30 notifications for the signed-in user,
 * unread first.
 *
 * Contract: GET /api/v1/me/notifications
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function listNotifications(repo, user) {
  if (!user?.id) throw forbidden("Sign in to continue.");
  const rows = await repo.listNotifications(user.id);
  return listResult(orderNotifications(rows));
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
    return Response.json({ ok: true, data: await listNotifications(createRepository(base44), user, body) });
  } catch (error) {
    return failureResponse(error);
  }
});