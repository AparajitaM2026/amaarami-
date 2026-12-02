import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, validation, conflict, notFound } from "../../shared/accounts.ts";
import {
  createCatalogueRepository,
  auditRow,
  normalizeSlug,
  normalizeName,
  integerIn,
} from "../../shared/catalogue.ts";

/**
 * genre_upsert — create or edit a genre.
 *
 * Contract: PUT /api/v1/admin/genres → Genre
 * Permission: genres_tags.edit
 */

// ===== LOGIC (portable) =====
export async function upsertGenre(repo, guard, user, input, req) {
  await guard("genres_tags", "edit");
  const name = normalizeName(input?.name, "A genre name", 60);
  const slug = normalizeSlug(input?.slug, name);
  const rows = await repo.listGenres();
  const id = String(input?.id ?? "");
  const existing = id ? rows.find((row) => row.id === id) : rows.find((row) => row.slug === slug);
  if (id && !existing) throw notFound("That genre no longer exists.");
  if (rows.some((row) => row.slug === slug && row.id !== existing?.id)) {
    throw conflict("Another genre already uses that slug.");
  }

  const fields = {
    name,
    slug,
    is_active: input?.is_active !== false,
    sort_order: integerIn(input?.sort_order ?? existing?.sort_order ?? rows.length + 1, {
      min: 0,
      max: 9999,
      label: "Order",
    }),
  };

  const saved = existing ? await repo.updateGenre(existing.id, fields) : await repo.createGenre(fields);
  await repo.createAudit(
    auditRow(user, req, {
      action: existing ? "catalogue.genre.update" : "catalogue.genre.create",
      entity_type: "Genre",
      entity_id: saved.id,
      before: existing ? { name: existing.name, slug: existing.slug, is_active: existing.is_active } : null,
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
    const data = await upsertGenre(createRepository(base44), createPermissionGuard(base44, user), user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});