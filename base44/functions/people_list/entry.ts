import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse } from "../../shared/accounts.ts";
import { createCatalogueRepository, paginate } from "../../shared/catalogue.ts";

/**
 * people_list — the people directory with a credit count per person.
 *
 * Contract: GET /api/v1/admin/people?search= → ListResult<Person + credit_count>
 * Permission: people.view
 */

// ===== LOGIC (portable) =====
export async function listPeople(repo, guard, input) {
  await guard("people", "view");
  const search = String(input?.search ?? "").trim().toLowerCase();
  const rows = (await repo.listPeople())
    .filter(
      (row) =>
        !search ||
        String(row.name ?? "").toLowerCase().includes(search) ||
        String(row.bio ?? "").toLowerCase().includes(search),
    )
    .sort((left, right) => String(left.name).localeCompare(String(right.name)));

  const credits = await repo.listCreditsByPersonIds(rows.map((row) => row.id));
  const counts = credits.reduce((acc, row) => {
    acc[row.person_id] = (acc[row.person_id] ?? 0) + 1;
    return acc;
  }, {});

  return paginate(
    rows.map((row) => ({ ...row, credit_count: counts[row.id] ?? 0 })),
    input?.page,
    input?.page_size ?? 50,
  );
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
    const url = new URL(req.url);
    const data = await listPeople(createRepository(base44), createPermissionGuard(base44, user), {
      search: url.searchParams.get("search") ?? "",
      page: url.searchParams.get("page") ?? 1,
    });
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});