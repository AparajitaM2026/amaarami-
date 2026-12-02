import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  failureResponse,
  notFound,
  readBody,
  validation,
} from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import {
  PLAN_PERIODS,
  auditRow,
  createBillingRepository,
  num,
  priceView,
} from "../../shared/billing.ts";

/**
 * planPrice_upsert — one price for one plan, market and period. The currency
 * and billing company come from the Market, never from the browser. Only one
 * price per plan + market + period stays active.
 *
 * Contract: PUT /api/v1/admin/plan-prices → PlanPrice
 * Permission: plans.edit
 */

// ===== LOGIC (portable) =====
export async function upsertPlanPrice(repo, user, input) {
  const planId = String(input?.plan_id ?? "").trim();
  const marketCode = String(input?.market_code ?? "").trim().toUpperCase();
  const period = String(input?.period ?? "").trim();
  if (!planId) throw validation("Choose a plan.");
  if (!marketCode) throw validation("Choose a market.");
  if (!PLAN_PERIODS.includes(period)) throw validation("Choose a billing period.");
  const amount = Math.round(num(input?.amount_minor, -1));
  if (!Number.isFinite(amount) || amount < 0) throw validation("Enter a price.");

  const plan = await repo.getPlan(planId);
  if (!plan) throw notFound("That plan no longer exists.");
  const market = await repo.getMarket(marketCode);
  if (!market) throw notFound("That market no longer exists.");

  const id = String(input?.id ?? "").trim();
  const existing = id ? await repo.getPlanPrice(id) : null;
  const data = {
    plan_id: plan.id,
    market_code: market.code,
    billing_entity_id: market.billing_entity_id ?? "",
    currency: market.currency,
    period,
    amount_minor: amount,
    is_tax_inclusive: input?.is_tax_inclusive !== false,
    trial_days: Math.max(0, num(input?.trial_days)),
    provider_price_ref: existing?.provider_price_ref ?? `price_${plan.code}_${market.code.toLowerCase()}_${period}`,
    is_active: input?.is_active !== false,
  };

  const saved = existing
    ? await repo.updatePrice(existing.id, data)
    : await repo.createPrice(data);

  if (saved.is_active !== false) {
    const siblings = (await repo.listPrices()).filter(
      (row) =>
        row.id !== saved.id &&
        row.plan_id === plan.id &&
        String(row.market_code).toUpperCase() === market.code &&
        row.period === period &&
        row.is_active !== false,
    );
    for (const sibling of siblings) {
      await repo.updatePrice(sibling.id, { is_active: false });
    }
  }

  await repo.createAudit(
    auditRow(user, {
      action: existing ? "plan_price.update" : "plan_price.create",
      entity_type: "PlanPrice",
      entity_id: saved.id,
      before: existing,
      after: saved,
    }),
  );
  return priceView(saved);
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
    await requirePermission(createAuthzRepository(base44), user, "plans", "edit");
    const body = await readBody(req);
    const data = await upsertPlanPrice(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});