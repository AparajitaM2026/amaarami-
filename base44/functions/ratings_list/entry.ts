import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authenticate, failureResponse, createAccountsRepository } from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";

/**
 * ratings_list — the maturity ladder a profile can be given, lowest first.
 *
 * Contract: GET /api/v1/maturity-ratings → ListResult<MaturityRating>
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export function listRatings(rows) {
  const items = [...(Array.isArray(rows) ? rows : [])].sort(
    (left, right) =>
      (left.min_age ?? 0) - (right.min_age ?? 0) ||
      (left.sort_order ?? 0) - (right.sort_order ?? 0),
  );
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
    await authenticate(base44);
    const repo = createRepository(base44);
    const data = listRatings(await repo.listRatings());
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});