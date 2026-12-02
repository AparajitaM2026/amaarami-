import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import { deleteLicenceWindow } from "../../shared/rights.ts";

/**
 * licenceWindow_delete — removes one window. Titles are never unpublished by a
 * window ending; the availability rule simply stops showing them.
 *
 * Contract: DELETE /api/v1/admin/licence-windows/{id} → { id }
 * Permission: rights.delete
 */

// ===== LOGIC (portable) =====
export async function removeWindow(repo, guard, user, input, req) {
  return deleteLicenceWindow(repo, guard, user, input, req);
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
    const data = await removeWindow(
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