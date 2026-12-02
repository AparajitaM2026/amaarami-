import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { createBillingRepository, num } from "../../shared/billing.ts";

/**
 * taxRules_list — the tax rules per billing company, with the worldwide-tax
 * warning the admin banner shows until a real approach is decided.
 *
 * Contract: GET /api/v1/admin/tax-rules → { rules, billing_entities, worldwide_warning }
 * Permission: plans.view
 */

// ===== LOGIC (portable) =====
export async function listTaxRules(repo) {
  const [rules, billings] = await Promise.all([repo.listTaxRules(), repo.listBillingEntities()]);
  const billingById = new Map(billings.map((row) => [row.id, row]));
  const rows = rules.map((rule) => ({
    id: rule.id,
    billing_entity_id: rule.billing_entity_id,
    billing_legal_name: billingById.get(rule.billing_entity_id)?.legal_name ?? "",
    country: rule.country ?? "",
    tax_name: rule.tax_name ?? "",
    rate_bps: num(rule.rate_bps),
    applies_from: rule.applies_from ?? "",
    applies_to: rule.applies_to ?? "",
  }));
  return {
    rules: rows,
    billing_entities: billings.map((row) => ({
      id: row.id,
      legal_name: row.legal_name,
      country: row.country ?? "",
    })),
    // A default (no country) rule at 0 bps means the worldwide approach is open.
    worldwide_warning: rows.some((rule) => !rule.country && num(rule.rate_bps) === 0),
  };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createBillingRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    await requirePermission(createAuthzRepository(base44), user, "plans", "view");
    const data = await listTaxRules(createRepository(base44));
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});