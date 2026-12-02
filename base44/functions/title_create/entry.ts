import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, conflict } from "../../shared/accounts.ts";
import {
  createCatalogueRepository,
  auditRow,
  historyRow,
  moduleForType,
  normalizeTitleInput,
  nowIso,
} from "../../shared/catalogue.ts";

/**
 * title_create — a new draft movie or series.
 *
 * Contract: POST /api/v1/admin/titles → Title
 * Permission: titles.create (movies) / series.create (series)
 */

// ===== LOGIC (portable) =====
export async function createTitle(repo, guard, user, input, req) {
  const fields = normalizeTitleInput(input);
  await guard(moduleForType(fields.type), "create");

  const clash = await repo.findTitleBySlug(fields.slug);
  if (clash) throw conflict("Another title already uses that slug.");

  const saved = await repo.createTitle({ ...fields, status: "draft" });

  await repo.createHistory(
    historyRow({
      entity_type: "title",
      entity_id: saved.id,
      from_status: "",
      to_status: "draft",
      changed_by: user?.id,
      comment: "Title created.",
    }),
  );
  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.title.create",
      entity_type: "Title",
      entity_id: saved.id,
      after: { type: fields.type, slug: fields.slug, original_title: fields.original_title },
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
    const data = await createTitle(createRepository(base44), createPermissionGuard(base44, user), user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});