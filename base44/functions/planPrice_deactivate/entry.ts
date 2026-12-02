import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { auditRow, createBillingRepository, priceView } from "../../shared/billing.ts";

/**
 * planPrice_deactivate — stop selling one price without deleting it, so the
 * subscriptions already on it keep their history.
 *
 * Contract: POST /api/v1/admin/plan-prices/{id}/deactivate → PlanPrice
 * Permission: plans.edit
 */

// ===== LOGIC (portable) =====
export async function deactivatePlanPrice(repo, user, input) {
  const id = String(input?.id ?? "").trim();
  const existing = id ? await repo.getPlanPrice(id) : null;
  if (!existing) throw notFound("That price no longer exists.");
  const saved = await repo.updatePrice(existing.id, { is_active: false });
  await repo.createAudit(
    auditRow(user, {
      action: "plan_price.deactivate",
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
    const data = await deactivatePlanPrice(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});