import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, validation } from "../../shared/accounts.ts";
import { applyTitleStatusChange, createCatalogueRepository } from "../../shared/catalogue.ts";

/**
 * titles_bulkChangeStatus — Submit for review or Archive several titles at once.
 * Each title is checked on its own; the answer says what went through.
 *
 * Contract: POST /api/v1/admin/titles/bulk-status → { updated, updated_count, skipped }
 * Permission: titles / series, per transition (see title_changeStatus)
 */

// ===== LOGIC (portable) =====
export async function bulkChangeTitleStatus(repo, guard, user, input, req) {
  const ids = [...new Set((Array.isArray(input?.ids) ? input.ids : []).map(String))];
  if (!ids.length) throw validation("Select at least one title.");
  if (ids.length > 100) throw validation("Change at most 100 titles at once.");

  const updated = [];
  const skipped = [];
  for (const id of ids) {
    try {
      await applyTitleStatusChange(
        repo,
        guard,
        user,
        { id, to_status: input?.to_status, comment: input?.comment },
        req,
      );
      updated.push(id);
    } catch (error) {
      skipped.push({ id, message: error?.message ?? "Could not change this title." });
    }
  }
  return { updated, updated_count: updated.length, skipped };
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
    const data = await bulkChangeTitleStatus(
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