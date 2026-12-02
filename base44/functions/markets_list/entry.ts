import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { failureResponse, createAccountsRepository } from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";

/**
 * markets_list — every pricing region, with its billing company and the billing
 * companies an admin can pick from.
 *
 * Contract: GET /api/v1/admin/markets → ListResult<Market>
 * Permission: settings.view
 */

// ===== LOGIC (portable) =====
export function buildMarketList(marketRows, billingRows) {
  const billing = Array.isArray(billingRows) ? billingRows : [];
  const items = [...(Array.isArray(marketRows) ? marketRows : [])]
    .sort(
      (left, right) =>
        (left.sort_order ?? 0) - (right.sort_order ?? 0) ||
        String(left.code).localeCompare(String(right.code)),
    )
    .map((row) => ({
      ...row,
      countries: Array.isArray(row.countries) ? row.countries : [],
      billing_entity_name: billing.find((entity) => entity.id === row.billing_entity_id)?.legal_name ?? null,
      country_count: Array.isArray(row.countries) ? row.countries.length : 0,
    }));
  return {
    ...listResult(items),
    billing_entities: billing.map((entity) => ({
      id: entity.id,
      legal_name: entity.legal_name,
      currency: entity.currency ?? "",
    })),
  };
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
    const [marketRows, billingRows] = await Promise.all([repo.listMarkets(), repo.listBilling()]);
    const data = buildMarketList(marketRows, billingRows);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});