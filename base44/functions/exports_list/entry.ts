import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { num, toMs } from "../../shared/billing.ts";
import { createAnalyticsRepository } from "../../shared/analytics.ts";
import { paginateRows } from "../../shared/subscribers.ts";

/**
 * exports_list — the export history: who exported what, how many rows and when.
 * Re-downloading repeats export_create with the same filters.
 *
 * Contract: GET /api/v1/admin/exports → ListResult<ExportJob + requester>
 * Permission: exports.view
 */

// ===== LOGIC (portable) =====
export async function listExports(repo, input) {
  const [jobs, users] = await Promise.all([repo.listExportJobs(), repo.listUsers()]);
  const userById = new Map(users.map((row) => [row.id, row]));
  const rows = jobs
    .sort((left, right) => (toMs(right.created_date) || 0) - (toMs(left.created_date) || 0))
    .map((row) => {
      const requester = userById.get(row.requested_by) ?? null;
      return {
        id: row.id,
        requested_by: row.requested_by ?? "",
        requester_email: requester?.email ?? "",
        entity_name: row.entity_name,
        filters: row.filters ?? {},
        row_count: num(row.row_count),
        status: row.status,
        completed_at: row.completed_at ?? "",
        created_date: row.created_date ?? "",
      };
    });
  return paginateRows(rows, { page: input?.page, page_size: input?.page_size ?? 25 });
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createAnalyticsRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    await requirePermission(createAuthzRepository(base44), user, "exports", "view");
    const body = await readBody(req);
    const data = await listExports(createRepository(base44), body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});