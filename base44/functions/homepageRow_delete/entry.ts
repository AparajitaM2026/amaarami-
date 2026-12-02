import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, notFound } from "../../shared/accounts.ts";
import { auditRow } from "../../shared/catalogue.ts";
import { createDiscoveryRepository } from "../../shared/discovery.ts";

/**
 * homepageRow_delete — remove a row and its curated items.
 *
 * Contract: DELETE /api/v1/admin/homepage/rows/{id}
 * Permission: homepage_rows.delete
 */

// ===== LOGIC (portable) =====
export async function deleteHomepageRow(repo, guard, user, req, input) {
  await guard("homepage_rows", "delete");
  const id = String(input?.id ?? "");
  const existing = id ? await repo.getRow(id) : null;
  if (!existing) throw notFound("That row no longer exists.");

  await repo.replaceRowItems(id, []);
  await repo.deleteRow(id);

  await repo.createAudit(
    auditRow(user, req, {
      action: "homepage.row_deleted",
      entity_type: "HomepageRow",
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
    const data = await deleteHomepageRow(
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