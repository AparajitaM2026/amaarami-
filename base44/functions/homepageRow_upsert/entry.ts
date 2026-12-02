import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, notFound } from "../../shared/accounts.ts";
import { auditRow } from "../../shared/catalogue.ts";
import { createDiscoveryRepository } from "../../shared/discovery.ts";
import { normalizeRowInput } from "../../shared/homepageAdmin.ts";

/**
 * homepageRow_upsert — create or update one home row.
 *
 * Contract: PUT /api/v1/admin/homepage/rows/{id}
 * Permission: homepage_rows.create (new) / homepage_rows.edit (existing)
 */

// ===== LOGIC (portable) =====
export async function upsertHomepageRow(repo, guard, user, req, input) {
  const id = String(input?.id ?? "");
  const existing = id ? await repo.getRow(id) : null;
  if (id && !existing) throw notFound("That row no longer exists.");
  await guard("homepage_rows", existing ? "edit" : "create");

  const rows = await repo.listRows();
  const normalized = normalizeRowInput(input);
  const patch = {
    ...normalized,
    sort_order:
      input?.sort_order === undefined || input?.sort_order === null
        ? existing?.sort_order ?? rows.length
        : normalized.sort_order,
  };

  const saved = existing ? await repo.updateRow(id, patch) : await repo.createRow(patch);

  await repo.createAudit(
    auditRow(user, req, {
      action: existing ? "homepage.row_updated" : "homepage.row_created",
      entity_type: "HomepageRow",
      entity_id: saved.id,
      before: existing,
      after: patch,
    }),
  );

  return saved;
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createDiscoveryRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const data = await upsertHomepageRow(
      createRepository(base44),
      createPermissionGuard(base44, user),
      user,
      req,
      body,
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});