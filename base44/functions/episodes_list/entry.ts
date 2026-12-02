import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, notFound } from "../../shared/accounts.ts";
import { createCatalogueRepository } from "../../shared/catalogue.ts";
import { listResult } from "../../shared/list.ts";

/**
 * episodes_list — the episodes of one season, in number order.
 *
 * Contract: GET /api/v1/admin/seasons/{id}/episodes → ListResult<Episode>
 * Permission: series.view
 */

// ===== LOGIC (portable) =====
export async function listEpisodes(repo, guard, input) {
  await guard("series", "view");
  const season = await repo.getSeason(String(input?.season_id ?? ""));
  if (!season) throw notFound("That season no longer exists.");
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
    const data = await listEpisodes(createRepository(base44), createPermissionGuard(base44, user), body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});