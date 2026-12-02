import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, notFound } from "../../shared/accounts.ts";
import { createCatalogueRepository, auditRow } from "../../shared/catalogue.ts";

/**
 * episode_delete — remove an episode.
 *
 * Contract: DELETE /api/v1/admin/episodes/{id} → { id }
 * Permission: series.edit
 */

// ===== LOGIC (portable) =====
export async function deleteEpisode(repo, guard, user, input, req) {
  await guard("series", "edit");
  const episode = await repo.getEpisode(String(input?.id ?? ""));
  if (!episode) throw notFound("That episode no longer exists.");

  await repo.deleteEpisode(episode.id);
  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.episode.delete",
      entity_type: "Episode",
      entity_id: episode.id,
      before: {
        season_id: episode.season_id,
        episode_number: episode.episode_number,
        name: episode.name,
      },
    }),
  );
  return { id: episode.id };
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
    const data = await deleteEpisode(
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