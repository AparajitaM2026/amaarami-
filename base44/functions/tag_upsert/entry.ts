import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, validation, conflict, notFound } from "../../shared/accounts.ts";
import {
  createCatalogueRepository,
  auditRow,
  normalizeSlug,
  normalizeName,
  TAG_TYPES,
} from "../../shared/catalogue.ts";

/**
 * tag_upsert — create or edit a tag.
 *
 * Contract: PUT /api/v1/admin/tags → Tag
 * Permission: genres_tags.edit
 */

// ===== LOGIC (portable) =====
export async function upsertTag(repo, guard, user, input, req) {
  await guard("genres_tags", "edit");
  const name = normalizeName(input?.name, "A tag name", 60);
  const slug = normalizeSlug(input?.slug, name);
  const tagType = String(input?.tag_type ?? "");
  if (!TAG_TYPES.includes(tagType)) throw validation("Choose tag, mood or category.");
  const rows = await repo.listTags({});
  const id = String(input?.id ?? "");
  const existing = id ? rows.find((row) => row.id === id) : rows.find((row) => row.slug === slug);
  if (id && !existing) throw notFound("That tag no longer exists.");
  if (rows.some((row) => row.slug === slug && row.id !== existing?.id)) {
    throw conflict("Another tag already uses that slug.");
  }

  const fields = { name, slug, tag_type: tagType };
  const saved = existing ? await repo.updateTag(existing.id, fields) : await repo.createTag(fields);
  await repo.createAudit(
    auditRow(user, req, {
      action: existing ? "catalogue.tag.update" : "catalogue.tag.create",
      entity_type: "Tag",
      entity_id: saved.id,
      before: existing ? { name: existing.name, tag_type: existing.tag_type } : null,
      after: fields,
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
    const data = await upsertTag(createRepository(base44), createPermissionGuard(base44, user), user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});