import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse } from "../../shared/accounts.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import { listUnlicensedPublished } from "../../shared/rights.ts";

/**
 * rights_unlicensedPublished — published titles with no window active anywhere.
 * Nothing unpublishes them; this is the Rights page's worklist.
 *
 * Contract: GET /api/v1/admin/rights/unlicensed-published → ListResult<Title>
 * Permission: rights.view
 */

// ===== LOGIC (portable) =====
export async function listUnlicensed(repo, guard) {
  return listUnlicensedPublished(repo, guard);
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
    const data = await listUnlicensed(
      createRepository(base44),
      createPermissionGuard(base44, user),
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});