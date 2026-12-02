import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, notFound, validation } from "../../shared/accounts.ts";
import {
  createCatalogueRepository,
  auditRow,
  moduleForType,
  normalizeLocalizationInput,
} from "../../shared/catalogue.ts";

/**
 * title_upsertLocalization — one card per language; one row per title+language.
 *
 * Contract: PUT /api/v1/admin/titles/{id}/localizations → TitleLocalization
 * Permission: titles.edit / series.edit
 */

// ===== LOGIC (portable) =====
export async function upsertTitleLocalization(repo, guard, user, input, req) {
  const title = await repo.getTitle(String(input?.id ?? ""));
  if (!title || title.deleted_at) throw notFound("That title no longer exists.");
  await guard(moduleForType(title.type), "edit");

  const fields = normalizeLocalizationInput(input);
  const language = await repo.findLanguageByCode(fields.language_code);
  if (!language) throw validation("Add that language in Genres & Tags → Languages first.");

  const existing = await repo.findLocalization(title.id, fields.language_code);
  const saved = existing
    ? await repo.updateLocalization(existing.id, fields)
    : await repo.createLocalization({ title_id: title.id, ...fields });

  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.title.localization",
      entity_type: "TitleLocalization",
      entity_id: saved.id,
      before: existing ? { name: existing.name, synopsis_short: existing.synopsis_short } : null,
      after: { language_code: fields.language_code, name: fields.name },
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
    const data = await upsertTitleLocalization(
      createRepository(base44),
      createPermissionGuard(base44, user),
      user,
      body,
      req,
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});