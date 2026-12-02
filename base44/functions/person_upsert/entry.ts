import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, validation, conflict, notFound } from "../../shared/accounts.ts";
import { createCatalogueRepository, auditRow, normalizeName, optionalText } from "../../shared/catalogue.ts";

/**
 * person_upsert — create or edit a person. The photo is uploaded by the client
 * through storageService, which sends the stored key and URL here.
 *
 * Contract: PUT /api/v1/admin/people → Person
 * Permission: people.create (new) / people.edit (existing)
 */

// ===== LOGIC (portable) =====
export async function upsertPerson(repo, guard, user, input, req) {
  const id = String(input?.id ?? "");
  await guard("people", id ? "edit" : "create");

  const name = normalizeName(input?.name, "A name", 120);
  const rows = await repo.listPeople();
  const existing = id ? rows.find((row) => row.id === id) ?? (await repo.getPerson(id)) : null;
  if (id && !existing) throw notFound("That person no longer exists.");
  const clash = rows.find(
    (row) => String(row.name).toLowerCase() === name.toLowerCase() && row.id !== existing?.id,
  );
  if (clash) throw conflict("Someone with that name is already in the directory.");

  const fields = {
    name,
    bio: optionalText(input?.bio, 2000),
    photo_key: String(input?.photo_key ?? existing?.photo_key ?? ""),
    photo_url: String(input?.photo_url ?? existing?.photo_url ?? ""),
  };
  if (fields.photo_key && !fields.photo_url) throw validation("Upload the photo again.");

  const saved = existing ? await repo.updatePerson(existing.id, fields) : await repo.createPerson(fields);
  await repo.createAudit(
    auditRow(user, req, {
      action: existing ? "catalogue.person.update" : "catalogue.person.create",
      entity_type: "Person",
      entity_id: saved.id,
      before: existing ? { name: existing.name } : null,
      after: { name: fields.name, photo_url: fields.photo_url },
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
    const data = await upsertPerson(createRepository(base44), createPermissionGuard(base44, user), user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});