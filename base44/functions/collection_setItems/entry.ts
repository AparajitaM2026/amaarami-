import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import { setCollectionItems } from "../../shared/collections.ts";

/**
 * collection_setItems — replaces the ordered title list (sort_order 1..n).
 *
 * Contract: PUT /api/v1/admin/collections/{id}/items → ListResult<CollectionItem>
 * Permission: collections.edit
 */

// ===== LOGIC (portable) =====
export async function saveCollectionItems(repo, guard, user, input, req) {
  return setCollectionItems(repo, guard, user, input, req);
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
    const data = await saveCollectionItems(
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