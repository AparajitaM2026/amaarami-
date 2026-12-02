import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { auditRow } from "../../shared/catalogue.ts";
import { createDiscoveryRepository } from "../../shared/discovery.ts";
import { normalizeReorder } from "../../shared/homepageAdmin.ts";

/**
 * homepageRows_reorder — drag-and-drop order of the home rows.
 *
 * Contract: POST /api/v1/admin/homepage/rows/reorder
 * Permission: homepage_rows.edit
 */

// ===== LOGIC (portable) =====
export async function reorderHomepageRows(repo, guard, user, req, input) {
  await guard("homepage_rows", "edit");
  const rows = await repo.listRows();
  const ids = normalizeReorder(input?.ids, rows.map((row) => row.id));

  for (let index = 0; index < ids.length; index += 1) {
    await repo.updateRow(ids[index], { sort_order: index });
  }

  await repo.createAudit(
    auditRow(user, req, {
      action: "homepage.rows_reordered",
      entity_type: "HomepageRow",
      entity_id: "",
      after: { ids },
    }),
  );

  return { ids };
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
    const data = await reorderHomepageRows(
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