import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, notFound, validation } from "../../shared/accounts.ts";
import { auditRow } from "../../shared/catalogue.ts";
import { createDiscoveryRepository } from "../../shared/discovery.ts";

/**
 * homepageRow_setItems — the ordered title list of a curated or top-10 row.
 *
 * Contract: POST /api/v1/admin/homepage/rows/{id}/items
 * Permission: homepage_rows.edit
 */

// ===== LOGIC (portable) =====
export async function setHomepageRowItems(repo, guard, user, req, input) {
  await guard("homepage_rows", "edit");

  const rowId = String(input?.row_id ?? "");
  const row = rowId ? await repo.getRow(rowId) : null;
  if (!row) throw notFound("That row no longer exists.");
  if (row.row_type !== "curated" && row.row_type !== "top10") {
    throw validation("Only curated and top 10 rows hold a title list.");
  }

  const titleIds = [...new Set((Array.isArray(input?.title_ids) ? input.title_ids : []).map(String).filter(Boolean))];
  const existing = await repo.listRowItems();
  const previous = existing
    .filter((item) => item.row_id === rowId)
    .sort((left, right) => Number(left.sort_order) - Number(right.sort_order))
    .map((item) => item.title_id);

  await repo.replaceRowItems(
    rowId,
    titleIds.map((titleId, index) => ({ row_id: rowId, title_id: titleId, sort_order: index })),
  );

  await repo.createAudit(
    auditRow(user, req, {
      action: "homepage.row_items_set",
      entity_type: "HomepageRow",
      entity_id: rowId,
      before: { title_ids: previous },
      after: { title_ids: titleIds },
    }),
  );

  return { row_id: rowId, title_ids: titleIds };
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
    const data = await setHomepageRowItems(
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