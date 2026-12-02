import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, conflict, notFound } from "../../shared/accounts.ts";
import { createCatalogueRepository, auditRow } from "../../shared/catalogue.ts";

/**
 * tag_delete — remove a tag that no title uses.
 *
 * Contract: DELETE /api/v1/admin/tags/{id} → { id }
 * Permission: genres_tags.delete
 */

// ===== LOGIC (portable) =====
export async function deleteTag(repo, guard, user, input, req) {
  await guard("genres_tags", "delete");
  const id = String(input?.id ?? "");
  const tag = id ? await repo.getTag(id) : null;
  if (!tag) throw notFound("That tag no longer exists.");
  const usage = await repo.listTagUsage(id);
  if (usage.length) {
    throw conflict("This tag is used by a title. Remove it from titles first.");
  }
  await repo.deleteTag(id);
  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.tag.delete",
      entity_type: "Tag",
      entity_id: id,
      before: { name: tag.name, tag_type: tag.tag_type },
    }),
  );
  return { id };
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
    const data = await deleteTag(createRepository(base44), createPermissionGuard(base44, user), user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});