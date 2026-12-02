import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { failureResponse, createAccountsRepository, DATA_REQUEST_STATUS } from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";

/**
 * admin_dataRequests_list — every subscriber privacy request.
 *
 * Contract: GET /api/v1/admin/data-requests?status= → ListResult<DataRequest + user email>
 * Permission: data_requests.view
 */

// ===== LOGIC (portable) =====
export async function listDataRequests(repo, input) {
  const query = {};
  if (DATA_REQUEST_STATUS.includes(input?.status)) query.status = input.status;
  const rows = await repo.listDataRequests(query, 200);
  const users = await repo.listUsersByIds(rows.map((row) => row.user_id));
  const byId = new Map(users.map((user) => [user.id, user]));
  const items = rows.map((row) => ({
    ...row,
    user_email: byId.get(row.user_id)?.email ?? "",
    user_name: byId.get(row.user_id)?.full_name ?? "",
  }));
  return listResult(items);
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createAccountsRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    try {
      await requirePermission(createAuthzRepository(base44), user, "data_requests", "view");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }
    const url = new URL(req.url);
    const repo = createRepository(base44);
    const data = await listDataRequests(repo, { status: url.searchParams.get("status") ?? "" });
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});