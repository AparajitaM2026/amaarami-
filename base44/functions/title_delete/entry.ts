import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, notFound, validation } from "../../shared/accounts.ts";
import {
  createCatalogueRepository,
  auditRow,
  historyRow,
  moduleForType,
  nowIso,
} from "../../shared/catalogue.ts";

/**
 * title_delete — soft delete. Only a draft or an archived title can go.
 *
 * Contract: DELETE /api/v1/admin/titles/{id} → Title
 * Permission: titles.delete (movies) / series.delete (series)
 */

// ===== LOGIC (portable) =====
export async function deleteTitle(repo, guard, user, input, req) {
  const title = await repo.getTitle(String(input?.id ?? ""));
  if (!title || title.deleted_at) throw notFound("That title no longer exists.");
  await guard(moduleForType(title.type), "delete");

  if (title.status !== "draft" && title.status !== "archived") {
    throw validation("Only a draft or an archived title can be deleted.");
  }

  const saved = await repo.updateTitle(title.id, {
    status: "archived",
    deleted_at: nowIso(),
  });
  await repo.createHistory(
    historyRow({
      entity_type: "title",
      entity_id: title.id,
      from_status: title.status,
      to_status: "archived",
      changed_by: user?.id,
      comment: "Title deleted.",
    }),
  );
  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.title.delete",
      entity_type: "Title",
      entity_id: title.id,
      before: { slug: title.slug, status: title.status },
      after: { status: "archived", deleted_at: saved.deleted_at },
    }),
  );
  return saved;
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
    const data = await deleteTitle(createRepository(base44), createPermissionGuard(base44, user), user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});