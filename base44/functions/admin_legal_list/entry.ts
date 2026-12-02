import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { failureResponse, createAccountsRepository } from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";

/**
 * admin_legal_list — every version of every legal document.
 *
 * Contract: GET /api/v1/admin/legal → ListResult<LegalDocument>
 * Permission: settings.view
 */

// ===== LOGIC (portable) =====
export function sortDocuments(rows) {
  const items = [...(Array.isArray(rows) ? rows : [])].sort((left, right) => {
    const byType = String(left.doc_type).localeCompare(String(right.doc_type));
    if (byType !== 0) return byType;
    const byMarket = String(left.market ?? "").localeCompare(String(right.market ?? ""));
    if (byMarket !== 0) return byMarket;
    return Date.parse(right.created_date ?? 0) - Date.parse(left.created_date ?? 0);
  });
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
      await requirePermission(createAuthzRepository(base44), user, "settings", "view");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }
    const repo = createRepository(base44);
    const data = sortDocuments(await repo.listLegal({}));
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});