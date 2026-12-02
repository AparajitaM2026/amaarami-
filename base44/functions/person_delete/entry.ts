import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, conflict, notFound } from "../../shared/accounts.ts";
import { createCatalogueRepository, auditRow } from "../../shared/catalogue.ts";

/**
 * person_delete — remove a person nobody is credited on.
 *
 * Contract: DELETE /api/v1/admin/people/{id} → { id }
 * Permission: people.delete
 */

// ===== LOGIC (portable) =====
export async function deletePerson(repo, guard, user, input, req) {
  await guard("people", "delete");
  const person = await repo.getPerson(String(input?.id ?? ""));
  if (!person) throw notFound("That person no longer exists.");
  const credits = await repo.listCreditsByPerson(person.id);
  if (credits.length) {
    throw conflict("This person is credited on a title. Remove those credits first.");
  }
  await repo.deletePerson(person.id);
  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.person.delete",
      entity_type: "Person",
      entity_id: person.id,
      before: { name: person.name },
    }),
  );
  return { id: person.id };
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
    const data = await deletePerson(createRepository(base44), createPermissionGuard(base44, user), user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});