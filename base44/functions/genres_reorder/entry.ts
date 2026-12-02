import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, validation } from "../../shared/accounts.ts";
import { createCatalogueRepository, auditRow } from "../../shared/catalogue.ts";
import { listResult } from "../../shared/list.ts";

/**
 * genres_reorder — save the display order after a drag.
 *
 * Contract: PUT /api/v1/admin/genres/order → ListResult<Genre>
 * Permission: genres_tags.edit
 */

// ===== LOGIC (portable) =====
export async function reorderGenres(repo, guard, user, input, req) {
  await guard("genres_tags", "edit");
  const ids = [...new Set((Array.isArray(input?.ids) ? input.ids : []).map(String))];
  if (!ids.length) throw validation("Send the genres in their new order.");
  const rows = await repo.listGenres();
  const known = new Set(rows.map((row) => row.id));
  for (const id of ids) {
    if (!known.has(id)) throw validation("One of those genres no longer exists.");
  }
  for (let index = 0; index < ids.length; index += 1) {
    await repo.updateGenre(ids[index], { sort_order: index + 1 });
  }
  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.genre.reorder",
      entity_type: "Genre",
      after: { ids },
    }),
  );
  return listResult(await repo.listGenres());
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createCatalogueRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const data = await reorderGenres(createRepository(base44), createPermissionGuard(base44, user), user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});