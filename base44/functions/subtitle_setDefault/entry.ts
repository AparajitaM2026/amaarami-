import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import { setDefaultSubtitle } from "../../shared/video.ts";

/**
 * subtitle_setDefault — one default subtitle track per asset.
 *
 * Contract: POST /api/v1/admin/subtitles/{id}/default → SubtitleTrack
 * Permission: video_assets.edit
 */

// ===== LOGIC (portable) =====
export async function setDefaultSubtitleTrack(repo, guard, user, input, req) {
  return setDefaultSubtitle(repo, guard, user, input, req);
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createMediaRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const data = await setDefaultSubtitleTrack(
      createRepository(base44),
      createPermissionGuard(base44, user),
      user,
      body,
      req,
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});