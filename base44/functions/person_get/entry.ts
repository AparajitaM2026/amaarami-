import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, notFound } from "../../shared/accounts.ts";
import { createCatalogueRepository } from "../../shared/catalogue.ts";

/**
 * person_get — one person with the titles they are credited on.
 *
 * Contract: GET /api/v1/admin/people/{id} → Person + credited_titles
 * Permission: people.view
 */

// ===== LOGIC (portable) =====
export async function getPerson(repo, guard, input) {
  await guard("people", "view");
  const person = await repo.getPerson(String(input?.id ?? ""));
  if (!person) throw notFound("That person no longer exists.");

  const credits = await repo.listCreditsByPerson(person.id);
  const titleIds = [...new Set(credits.map((row) => row.title_id))];
  const titles = titleIds.length ? await repo.listTitles({ id: { $in: titleIds } }, "-updated_date", 200) : [];
  const byId = new Map(titles.map((title) => [title.id, title]));

  return {
    ...person,
    credits: credits
      .map((row) => {
        const title = byId.get(row.title_id);
        return {
          ...row,
          title_name: title?.original_title ?? "",
          title_type: title?.type ?? "",
          title_status: title?.status ?? "",
          title_slug: title?.slug ?? "",
        };
      })
      .filter((row) => row.title_name),
  };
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
    const data = await getPerson(createRepository(base44), createPermissionGuard(base44, user), body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});