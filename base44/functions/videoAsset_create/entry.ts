import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import { createVideoAsset } from "../../shared/video.ts";

/**
 * videoAsset_create — registers a stream with the VideoProvider simulator. The
 * asset starts in "processing"; an episode's main asset also becomes its
 * Episode.video_asset_id.
 *
 * Contract: POST /api/v1/admin/video-assets → VideoAsset
 * Permission: video_assets.create
 */

// ===== LOGIC (portable) =====
export async function createAsset(repo, guard, user, input, req) {
  return createVideoAsset(repo, guard, user, input, req);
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
    const data = await createAsset(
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