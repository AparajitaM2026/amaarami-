import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, validation, conflict, notFound } from "../../shared/accounts.ts";
import { createCatalogueRepository, auditRow } from "../../shared/catalogue.ts";

/**
 * language_upsert — create or edit a catalogue language.
 *
 * Contract: PUT /api/v1/admin/languages → Language
 * Permission: genres_tags.edit
 */

// ===== LOGIC (portable) =====
const CODE_PATTERN = /^[a-z]{2,3}$/;

export function normalizeLanguageInput(input) {
  const code = String(input?.code ?? "").trim().toLowerCase();
  if (!CODE_PATTERN.test(code)) throw validation("Use an ISO 639-1 code such as en, fr or ar.");
  const name = String(input?.name ?? "").trim();
  if (!name) throw validation("Give the language a name.");
  return {
    code,
    name: name.slice(0, 60),
    native_name: String(input?.native_name ?? "").trim().slice(0, 60),
    is_ui_language: input?.is_ui_language === true,
    is_rtl: input?.is_rtl === true,
  };
}

export async function upsertLanguage(repo, guard, user, input, req) {
  await guard("genres_tags", "edit");
  const fields = normalizeLanguageInput(input);
  const id = String(input?.id ?? "");
  const rows = await repo.listLanguages();
  const existing = id
    ? rows.find((row) => row.id === id) ?? (await repo.getLanguage(id))
    : rows.find((row) => row.code === fields.code);
  if (id && !existing) throw notFound("That language no longer exists.");
  if (rows.some((row) => row.code === fields.code && row.id !== existing?.id)) {
    throw conflict("Another language already uses that code.");
  }

  const saved = existing
    ? await repo.updateLanguage(existing.id, fields)
    : await repo.createLanguage(fields);

  await repo.createAudit(
    auditRow(user, req, {
      action: existing ? "catalogue.language.update" : "catalogue.language.create",
      entity_type: "Language",
      entity_id: saved.id,
      before: existing ? { code: existing.code, name: existing.name } : null,
      after: { code: fields.code, name: fields.name },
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
    const data = await upsertLanguage(createRepository(base44), createPermissionGuard(base44, user), user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});