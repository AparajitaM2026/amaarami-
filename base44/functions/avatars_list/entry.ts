import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authenticate, failureResponse, createAccountsRepository } from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";

/**
 * avatars_list — the avatar picker's options.
 *
 * Contract: GET /api/v1/avatars?kids_only= → ListResult<Avatar>
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export function selectAvatars(rows, { kidsOnly = false } = {}) {
  return (Array.isArray(rows) ? rows : [])
    .filter((row) => row.is_active !== false)
    .filter((row) => (kidsOnly ? row.is_kids_safe === true : true))
    .sort((left, right) => (left.sort_order ?? 0) - (right.sort_order ?? 0));
}

export async function listAvatars(repo, input) {
  const rows = await repo.listAvatars();
  return listResult(selectAvatars(rows, { kidsOnly: Boolean(input?.kids_only) }));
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
    const url = new URL(req.url);
    const repo = createRepository(base44);
    const data = await listAvatars(repo, { kids_only: url.searchParams.get("kids_only") === "true" });
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});