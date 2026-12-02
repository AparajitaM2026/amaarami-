import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import { upsertAudioTrack } from "../../shared/video.ts";

/**
 * audioTrack_upsert — audio track metadata. Real audio tracks come from the
 * video platform later; here it is a label the player would switch to.
 *
 * Contract: PUT /api/v1/admin/audio-tracks → AudioTrack
 * Permission: video_assets.edit
 */

// ===== LOGIC (portable) =====
export async function upsertAudio(repo, guard, user, input, req) {
  return upsertAudioTrack(repo, guard, user, input, req);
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
    const data = await upsertAudio(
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