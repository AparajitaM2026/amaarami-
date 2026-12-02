import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import { listArtwork } from "../../shared/artwork.ts";

/**
 * artwork_list — every image for one owner, primary first.
 *
 * Contract: GET /api/v1/admin/artwork?owner_type=&owner_id=
 * Permission: the owner's view (titles.view, series.view, collections.view, people.view)
 */

// ===== LOGIC (portable) =====
export async function listArtworkFor(repo, guard, input) {
  return listArtwork(repo, guard, input);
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
    const data = await listArtworkFor(
      createRepository(base44),
      createPermissionGuard(base44, user),
      body,
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});