import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, notFound, validation } from "../../shared/accounts.ts";
import {
  createCatalogueRepository,
  auditRow,
  moduleForType,
  normalizeGenreSelection,
} from "../../shared/catalogue.ts";

/**
 * title_setGenres — replace a title's genres; exactly one is primary.
 *
 * Contract: PUT /api/v1/admin/titles/{id}/genres → { title_id, genres }
 * Permission: titles.edit / series.edit
 */

// ===== LOGIC (portable) =====
export async function setTitleGenres(repo, guard, user, input, req) {
  const title = await repo.getTitle(String(input?.id ?? ""));
  if (!title || title.deleted_at) throw notFound("That title no longer exists.");
  await guard(moduleForType(title.type), "edit");

  const selection = normalizeGenreSelection(input);
  const genreRows = await repo.listGenres();
  const known = new Set(genreRows.map((row) => row.id));
  for (const row of selection) {
    if (!known.has(row.genre_id)) throw validation("One of those genres no longer exists.");
  }

  await repo.deleteTitleGenres(title.id);
  if (selection.length) {
    await repo.createTitleGenres(selection.map((row) => ({ title_id: title.id, ...row })));
  }
  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.title.genres",
      entity_type: "Title",
      entity_id: title.id,
      after: { genres: selection },
    }),
  );
  return { title_id: title.id, genres: selection };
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
    const data = await setTitleGenres(createRepository(base44), createPermissionGuard(base44, user), user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});