import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { failureResponse, createAccountsRepository } from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";

/**
 * admin_avatars_list — every avatar, including the inactive ones.
 *
 * Contract: GET /api/v1/admin/avatars → ListResult<Avatar>
 * Permission: profiles_devices.view
 */

// ===== LOGIC (portable) =====
export function listAllAvatars(rows) {
  const items = [...(Array.isArray(rows) ? rows : [])].sort(
    (left, right) => (left.sort_order ?? 0) - (right.sort_order ?? 0),
  );
  return listResult(items);
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createAccountsRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    try {
      await requirePermission(createAuthzRepository(base44), user, "profiles_devices", "view");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }
    const repo = createRepository(base44);
    const data = listAllAvatars(await repo.listAvatars());
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});