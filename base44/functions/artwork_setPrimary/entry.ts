import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import { setPrimaryArtwork } from "../../shared/artwork.ts";

/**
 * artwork_setPrimary — one primary image per owner, type and language.
 *
 * Contract: POST /api/v1/admin/artwork/{id}/primary → Artwork
 * Permission: the owner's edit
 */

// ===== LOGIC (portable) =====
export async function setPrimaryArtworkRecord(repo, guard, user, input, req) {
  return setPrimaryArtwork(repo, guard, user, input, req);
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
    const data = await setPrimaryArtworkRecord(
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