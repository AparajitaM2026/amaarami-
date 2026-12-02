import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authenticate, failureResponse, createAccountsRepository } from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";

/**
 * dataRequests_listMine — the caller's own privacy requests.
 *
 * Contract: GET /api/v1/me/data-requests → ListResult<DataRequest>
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export function summarizeRequests(rows) {
  const items = [...(Array.isArray(rows) ? rows : [])].sort(
    (left, right) => Date.parse(right.created_date ?? 0) - Date.parse(left.created_date ?? 0),
  );
  return listResult(items);
}

export async function listMyRequests(repo, user) {
  const rows = await repo.listDataRequests({ user_id: user.id }, 100);
  return summarizeRequests(rows);
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createAccountsRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await authenticate(base44);
    const repo = createRepository(base44);
    const data = await listMyRequests(repo, user);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});