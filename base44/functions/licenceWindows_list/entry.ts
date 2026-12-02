import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import { listLicenceWindows } from "../../shared/rights.ts";

/**
 * licenceWindows_list — windows by title, licensor, country or state
 * (active / upcoming / expired / expiring in 30 days).
 *
 * Contract: GET /api/v1/admin/licence-windows → ListResult<LicenceWindow + state>
 * Permission: rights.view
 */

// ===== LOGIC (portable) =====
export async function listWindows(repo, guard, input) {
  return listLicenceWindows(repo, guard, input);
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
    const data = await listWindows(
      createRepository(base44),
      createPermissionGuard(base44, user),
      body,
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});