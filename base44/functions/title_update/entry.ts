import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, conflict, notFound } from "../../shared/accounts.ts";
import {
  createCatalogueRepository,
  auditRow,
  moduleForType,
  normalizeTitleInput,
} from "../../shared/catalogue.ts";

/**
 * title_update — edit the details of a title. Status never changes here; the
 * workflow functions own it.
 *
 * Contract: PATCH /api/v1/admin/titles/{id} → Title
 * Permission: titles.edit (movies) / series.edit (series)
 */

// ===== LOGIC (portable) =====

/** The stored record in the shape normalizeTitleInput reads. */
function titleToInput(title) {
  return {
    type: title.type,
    slug: title.slug,
    original_title: title.original_title,
    release_year: title.release_year,
    runtime_min: title.runtime_min,
    maturity_rating_id: title.maturity_rating_id,
    original_language_code: title.original_language_code,
    publish_at: title.publish_at,
    unpublish_at: title.unpublish_at,
    territory_mode: title.territory_mode,
    territories: title.territories,
    min_plan_tier: title.min_plan_tier,
    is_original: title.is_original,
    intro_start_sec: title.intro_start_sec,
    intro_end_sec: title.intro_end_sec,
    credits_start_sec: title.credits_start_sec,
  };
}

export async function updateTitle(repo, guard, user, input, req) {
  const id = String(input?.id ?? "");
  const existing = await repo.getTitle(id);
  if (!existing || existing.deleted_at) throw notFound("That title no longer exists.");
  await guard(moduleForType(existing.type), "edit");

  const merged = { ...titleToInput(existing), ...input, type: existing.type };
  const fields = normalizeTitleInput(merged);

  if (fields.slug !== existing.slug) {
    const clash = await repo.findTitleBySlug(fields.slug);
    if (clash && clash.id !== existing.id) throw conflict("Another title already uses that slug.");
  }

  const saved = await repo.updateTitle(existing.id, fields);
  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.title.update",
      entity_type: "Title",
      entity_id: existing.id,
      before: {
        slug: existing.slug,
        original_title: existing.original_title,
        release_year: existing.release_year,
        territory_mode: existing.territory_mode,
        territories: existing.territories ?? [],
      },
      after: {
        slug: fields.slug,
        original_title: fields.original_title,
        release_year: fields.release_year,
        territory_mode: fields.territory_mode,
        territories: fields.territories,
      },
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
    const data = await updateTitle(createRepository(base44), createPermissionGuard(base44, user), user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});