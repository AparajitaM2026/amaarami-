import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse } from "../../shared/accounts.ts";
import { createCatalogueRepository } from "../../shared/catalogue.ts";
import { listResult } from "../../shared/list.ts";

/**
 * languages_list — the catalogue's languages, alphabetically.
 *
 * Contract: GET /api/v1/admin/languages → ListResult<Language>
 * Permission: genres_tags.view
 */

// ===== LOGIC (portable) =====
export async function listAllLanguages(repo, guard) {
  await guard("genres_tags", "view");
  return listResult(await repo.listLanguages());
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
    const data = await listAllLanguages(createRepository(base44), createPermissionGuard(base44, user));
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});