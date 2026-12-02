import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, notFound, validation } from "../../shared/accounts.ts";
import { createCatalogueRepository, auditRow, moduleForType } from "../../shared/catalogue.ts";

/**
 * title_setTags — replace a title's tags.
 *
 * Contract: PUT /api/v1/admin/titles/{id}/tags → { title_id, tag_ids }
 * Permission: titles.edit / series.edit
 */

// ===== LOGIC (portable) =====
export async function setTitleTags(repo, guard, user, input, req) {
  const title = await repo.getTitle(String(input?.id ?? ""));
  if (!title || title.deleted_at) throw notFound("That title no longer exists.");
  await guard(moduleForType(title.type), "edit");

  const tagIds = [...new Set((Array.isArray(input?.tag_ids) ? input.tag_ids : []).map(String))];
  const tagRows = await repo.listTags({});
  const known = new Set(tagRows.map((row) => row.id));
  for (const tagId of tagIds) {
    if (!known.has(tagId)) throw validation("One of those tags no longer exists.");
  }

  await repo.deleteTitleTags(title.id);
  if (tagIds.length) {
    await repo.createTitleTags(tagIds.map((tag_id) => ({ title_id: title.id, tag_id })));
  }
  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.title.tags",
      entity_type: "Title",
      entity_id: title.id,
      after: { tag_ids: tagIds },
    }),
  );
  return { title_id: title.id, tag_ids: tagIds };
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
    const data = await setTitleTags(createRepository(base44), createPermissionGuard(base44, user), user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});