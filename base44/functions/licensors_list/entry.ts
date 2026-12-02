import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import { listLicensors } from "../../shared/rights.ts";

/**
 * licensors_list — the licensor directory with its window counts.
 *
 * Contract: GET /api/v1/admin/licensors → ListResult<Licensor + window_count>
 * Permission: rights.view
 */

// ===== LOGIC (portable) =====
export async function listLicensorRows(repo, guard, input) {
  return listLicensors(repo, guard, input);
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
    const data = await listLicensorRows(
      createRepository(base44),
      createPermissionGuard(base44, user),
      body,
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});