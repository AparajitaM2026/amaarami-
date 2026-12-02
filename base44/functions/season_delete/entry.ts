import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, conflict, notFound } from "../../shared/accounts.ts";
import { createCatalogueRepository, auditRow } from "../../shared/catalogue.ts";

/**
 * season_delete — remove a season that has no published episode.
 *
 * Contract: DELETE /api/v1/admin/seasons/{id} → { id }
 * Permission: series.edit
 */

// ===== LOGIC (portable) =====
export async function deleteSeason(repo, guard, user, input, req) {
  await guard("series", "edit");
  const season = await repo.getSeason(String(input?.id ?? ""));
  if (!season) throw notFound("That season no longer exists.");

  const episodes = await repo.listEpisodes(season.id);
  if (episodes.some((row) => row.status === "published")) {
    throw conflict("This season has published episodes. Unpublish them before deleting it.");
  }

  await repo.deleteEpisodesBySeason(season.id);
  await repo.deleteSeason(season.id);
  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.season.delete",
      entity_type: "Season",
      entity_id: season.id,
      before: { title_id: season.title_id, season_number: season.season_number },
      after: { episodes_removed: episodes.length },
    }),
  );
  return { id: season.id, episodes_removed: episodes.length };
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
    const data = await deleteSeason(createRepository(base44), createPermissionGuard(base44, user), user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});