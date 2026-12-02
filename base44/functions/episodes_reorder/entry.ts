import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, validation, notFound } from "../../shared/accounts.ts";
import { createCatalogueRepository, auditRow } from "../../shared/catalogue.ts";
import { listResult } from "../../shared/list.ts";

/**
 * episodes_reorder — renumber a season's episodes after a drag.
 *
 * Contract: PUT /api/v1/admin/seasons/{id}/episodes/order → ListResult<Episode>
 * Permission: series.edit
 */

// ===== LOGIC (portable) =====
export async function reorderEpisodes(repo, guard, user, input, req) {
  await guard("series", "edit");
  const season = await repo.getSeason(String(input?.season_id ?? ""));
  if (!season) throw notFound("That season no longer exists.");

  const ids = [...new Set((Array.isArray(input?.ids) ? input.ids : []).map(String))];
  if (!ids.length) throw validation("Send the episodes in their new order.");

  const rows = await repo.listEpisodes(season.id);
  const known = new Set(rows.map((row) => row.id));
  for (const id of ids) {
    if (!known.has(id)) throw validation("One of those episodes no longer belongs to this season.");
  }

  // Park the numbers first so no step collides with a row it has not moved yet.
  for (const row of rows) {
    await repo.updateEpisode(row.id, { episode_number: row.episode_number + 5000 });
  }
  for (let index = 0; index < ids.length; index += 1) {
    await repo.updateEpisode(ids[index], { episode_number: index + 1 });
  }

  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.episodes.reorder",
      entity_type: "Season",
      entity_id: season.id,
      after: { ids },
    }),
  );
  return listResult(await repo.listEpisodes(season.id));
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
    const data = await reorderEpisodes(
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