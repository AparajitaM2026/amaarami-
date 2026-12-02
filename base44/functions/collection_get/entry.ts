import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import { getCollection } from "../../shared/collections.ts";

/**
 * collection_get — one collection with its titles in saved order.
 *
 * Contract: GET /api/v1/admin/collections/{id} → Collection + items[]
 * Permission: collections.view
 */

// ===== LOGIC (portable) =====
export async function getCollectionRecord(repo, guard, input) {
  return getCollection(repo, guard, input);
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
    const data = await getCollectionRecord(
      createRepository(base44),
      createPermissionGuard(base44, user),
      body,
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});