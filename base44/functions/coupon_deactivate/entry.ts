import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { auditRow } from "../../shared/billing.ts";
import { createCouponRepository } from "../../shared/coupons.ts";

/**
 * coupon_deactivate — switch a code off. It stays in history and on redemptions.
 *
 * Contract: POST /api/v1/admin/coupons/{id}/deactivate
 * Permission: coupons.edit
 */

// ===== LOGIC (portable) =====
export async function deactivateCoupon(repo, guard, user, input) {
  const id = String(input?.id ?? "");
  const existing = id ? await repo.getCoupon(id) : null;
  if (!existing) throw notFound("That coupon no longer exists.");
  await guard("coupons", "edit");
  const saved = await repo.updateCoupon(id, { is_active: false });
  await repo.createAudit(
    auditRow(user, {
      action: "coupon.deactivated",
      entity_type: "Coupon",
      entity_id: id,
      before: { is_active: existing.is_active !== false },
      after: { is_active: false },
    }),
  );
  return { id: saved.id, is_active: false };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createCouponRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const guard = async (moduleName, action) =>
      requirePermission(createAuthzRepository(base44), user, moduleName, action);
    const data = await deactivateCoupon(createRepository(base44), guard, user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});