import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import { upsertLicensor } from "../../shared/rights.ts";

/**
 * licensor_upsert — creates or edits a licensor.
 *
 * Contract: PUT /api/v1/admin/licensors → Licensor
 * Permission: rights.create / rights.edit
 */

// ===== LOGIC (portable) =====
export async function saveLicensor(repo, guard, user, input, req) {
  return upsertLicensor(repo, guard, user, input, req);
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
    const data = await saveLicensor(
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