import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import { createArtwork } from "../../shared/artwork.ts";

/**
 * artwork_create — records an uploaded image after checking its size and ratio.
 *
 * Contract: POST /api/v1/admin/artwork → Artwork
 * Permission: the owner's edit (titles.edit, series.edit, collections.edit, people.edit)
 */

// ===== LOGIC (portable) =====
export async function createArtworkRecord(repo, guard, user, input, req) {
  return createArtwork(repo, guard, user, input, req);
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
    const data = await createArtworkRecord(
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