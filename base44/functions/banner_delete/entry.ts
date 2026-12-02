import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, notFound } from "../../shared/accounts.ts";
import { auditRow } from "../../shared/catalogue.ts";
import { createDiscoveryRepository } from "../../shared/discovery.ts";

/**
 * banner_delete — remove one banner.
 *
 * Contract: DELETE /api/v1/admin/banners/{id}
 * Permission: banners.delete
 */

// ===== LOGIC (portable) =====
export async function deleteBanner(repo, guard, user, req, input) {
  await guard("banners", "delete");
  const id = String(input?.id ?? "");
  const existing = id ? await repo.getBanner(id) : null;
  if (!existing) throw notFound("That banner no longer exists.");

  await repo.deleteBanner(id);

  await repo.createAudit(
    auditRow(user, req, {
      action: "banner.deleted",
      entity_type: "Banner",
      entity_id: id,
      before: existing,
    }),
  );

  return { id };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createDiscoveryRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const data = await deleteBanner(
      createRepository(base44),
      createPermissionGuard(base44, user),
      user,
      req,
      body,
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});