import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse } from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";
import { createPlaybackRepository, num } from "../../shared/playback.ts";

/**
 * playback_errors_list — the Video Assets → Playback errors tab.
 *
 * Contract: GET /api/v1/admin/playback/errors
 * Permission: video_assets.view
 */

// ===== LOGIC (portable) =====
export async function listPlaybackErrors(repo, guard, input) {
  await guard("video_assets", "view");
  const limit = Math.min(200, Math.max(1, num(input?.limit, 50)));
  const rows = await repo.listPlaybackErrors(limit);
  const titles = await repo.listTitlesByIds(rows.map((row) => row.title_id).filter(Boolean));
  const sessions = await Promise.all(
    [...new Set(rows.map((row) => row.playback_session_id))].map((id) => repo.getSession(id)),
  );
  const sessionById = new Map(sessions.filter(Boolean).map((row) => [row.id, row]));
  const titleById = new Map((titles ?? []).map((row) => [row.id, row]));

  return listResult(
    rows.map((row) => {
      const session = sessionById.get(row.playback_session_id);
      return {
        id: row.id,
        occurred_at: row.occurred_at ?? "",
        error_code: row.error_code,
        message: row.message ?? "",
        browser: row.browser ?? "",
        player_version: row.player_version ?? "",
        title_name: session ? titleById.get(session.title_id)?.original_title ?? "" : "",
        profile_id: row.profile_id ?? "",
      };
    }),
  );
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
    const data = await listPlaybackErrors(
      createRepository(base44),
      createPermissionGuard(base44, user),
      {},
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});