import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, notFound, validation } from "../../shared/accounts.ts";
import {
  createCatalogueRepository,
  auditRow,
  moduleForType,
  normalizeCreditRows,
} from "../../shared/catalogue.ts";

/**
 * title_setCredits — replace the cast and crew, in display order.
 *
 * Contract: PUT /api/v1/admin/titles/{id}/credits → { title_id, credits }
 * Permission: titles.edit / series.edit
 */

// ===== LOGIC (portable) =====
export async function setTitleCredits(repo, guard, user, input, req) {
  const title = await repo.getTitle(String(input?.id ?? ""));
  if (!title || title.deleted_at) throw notFound("That title no longer exists.");
  await guard(moduleForType(title.type), "edit");

  const credits = normalizeCreditRows(input);
  const peopleRows = await repo.listPeople();
  const known = new Set(peopleRows.map((row) => row.id));
  for (const row of credits) {
    if (!known.has(row.person_id)) throw validation("One of those people no longer exists.");
  }

  await repo.deleteTitleCredits(title.id);
  if (credits.length) {
    await repo.createTitleCredits(credits.map((row) => ({ title_id: title.id, ...row })));
  }
  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.title.credits",
      entity_type: "Title",
      entity_id: title.id,
      after: { credits },
    }),
  );
  return { title_id: title.id, credits };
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
    const data = await setTitleCredits(createRepository(base44), createPermissionGuard(base44, user), user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});