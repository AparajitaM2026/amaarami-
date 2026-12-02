import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import { uploadSubtitle } from "../../shared/video.ts";

/**
 * subtitle_upload — records a WebVTT file already uploaded by the browser (an
 * .srt is converted to .vtt before it gets here).
 *
 * Contract: POST /api/v1/admin/subtitles → SubtitleTrack
 * Permission: video_assets.edit
 */

// ===== LOGIC (portable) =====
export async function uploadSubtitleTrack(repo, guard, user, input, req) {
  return uploadSubtitle(repo, guard, user, input, req);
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
    const data = await uploadSubtitleTrack(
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