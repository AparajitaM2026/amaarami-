import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse } from "../../shared/accounts.ts";
import {
  authzFailure,
  createAuthzRepository,
  requirePermission,
} from "../../shared/authz.ts";
import { createBillingRepository, num, planView } from "../../shared/billing.ts";

/**
 * plans_list — every plan with every price, plus the markets and billing
 * companies the price matrix is built from.
 *
 * Contract: GET /api/v1/admin/plans → { plans, markets, billing_entities }
 * Permission: plans.view
 */

// ===== LOGIC (portable) =====
export async function listPlans(repo) {
  const [plans, prices, markets, billings] = await Promise.all([
    repo.listPlans(),
    repo.listPrices(),
    repo.listMarkets(),
    repo.listBillingEntities(),
  ]);
  const byPlan = new Map();
  for (const price of prices) {
    const rows = byPlan.get(price.plan_id) ?? [];
    rows.push(price);
    byPlan.set(price.plan_id, rows);
  }
  return {
    plans: plans
      .sort((left, right) => num(left.sort_order) - num(right.sort_order) || num(left.tier_rank) - num(right.tier_rank))
      .map((plan) => planView(plan, byPlan.get(plan.id) ?? [])),
    markets: markets
      .sort((left, right) => num(left.sort_order) - num(right.sort_order))
      .map((market) => ({
        code: market.code,
        name: market.name,
        currency: market.currency,
        billing_entity_id: market.billing_entity_id ?? "",
        is_default: Boolean(market.is_default),
        is_active: market.is_active !== false,
      })),
    billing_entities: billings.map((row) => ({
      id: row.id,
      legal_name: row.legal_name,
      country: row.country ?? "",
      invoice_prefix: row.invoice_prefix ?? "",
    })),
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
    const data = await listPlans(createRepository(base44));
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});