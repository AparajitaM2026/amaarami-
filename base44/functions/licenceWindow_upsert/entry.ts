import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import { upsertLicenceWindow } from "../../shared/rights.ts";

/**
 * licenceWindow_upsert — an exclusive window overlapping another window for the
 * same title and country returns warnings, never a block.
 *
 * Contract: PUT /api/v1/admin/licence-windows → { window, warnings[] }
 * Permission: rights.create / rights.edit
 */

// ===== LOGIC (portable) =====
export async function saveWindow(repo, guard, user, input, req) {
  return upsertLicenceWindow(repo, guard, user, input, req);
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
    const data = await saveWindow(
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