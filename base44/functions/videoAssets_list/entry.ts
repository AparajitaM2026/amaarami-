import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import { listOwnerVideoAssets, listVideoAssets } from "../../shared/video.ts";

/**
 * videoAssets_list — every asset (Video Assets page) or one owner's assets with
 * their subtitle and audio tracks (the title editor's Video tab).
 *
 * Contract: GET /api/v1/admin/video-assets → ListResult<VideoAsset + owner_name>
 * Permission: video_assets.view
 */

// ===== LOGIC (portable) =====
export async function listAssets(repo, guard, input) {
  return input?.owner_id
    ? listOwnerVideoAssets(repo, guard, input)
    : listVideoAssets(repo, guard, input);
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
    const data = await listAssets(
      createRepository(base44),
      createPermissionGuard(base44, user),
      body,
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});