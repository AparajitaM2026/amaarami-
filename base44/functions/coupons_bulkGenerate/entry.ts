import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody, validation } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, createPermissionGuard, requirePermission } from "../../shared/authz.ts";
import { auditRow } from "../../shared/billing.ts";
import {
  COUPON_MAX_BULK,
  bulkCode,
  createCouponRepository,
  isCouponCode,
  normalizeCode,
} from "../../shared/coupons.ts";

/**
 * coupons_bulkGenerate — a batch of unique single-use codes from one template.
 *
 * Contract: POST /api/v1/admin/coupons/bulk → { created: string[] }
 * Permission: coupons.create
 */

// ===== LOGIC (portable) =====
export async function bulkGenerateCoupons(repo, guard, user, input) {
  await guard("coupons", "create");

  const prefix = normalizeCode(input?.prefix);
  if (!prefix || !/^[A-Z0-9]{2,10}$/.test(prefix)) {
    throw validation("A prefix is 2 to 10 letters or digits.");
  }
  const count = Math.round(Number(input?.count ?? 0));
  if (!Number.isFinite(count) || count < 1 || count > COUPON_MAX_BULK) {
    throw validation(`Generate between 1 and ${COUPON_MAX_BULK} codes.`);
  }
  const template = input?.template && typeof input.template === "object" ? input.template : {};
  const couponType = String(template.coupon_type ?? "percent");
  if (!["percent", "fixed", "free_period"].includes(couponType)) {
    throw validation("Choose a discount type.");
  }

  const existing = await repo.listCoupons();
  const taken = new Set(existing.map((row) => normalizeCode(row.code)));
  const stamp = Date.now();
  const created = [];

  for (let index = 0; created.length < count && index < count * 4; index += 1) {
    const code = bulkCode(prefix, stamp + index * 37);
    if (!isCouponCode(code) || taken.has(code)) continue;
    taken.add(code);
    const row = await repo.createCoupon({
      code,
      coupon_type: couponType,
      value: Math.round(Number(template.value ?? 0)),
      currency: couponType === "fixed" ? String(template.currency ?? "").trim().toUpperCase() : "",
      duration_cycles: 1,
      max_redemptions: 1,
      per_account_limit: 1,
      valid_from: String(template.valid_from ?? ""),
      valid_to: String(template.valid_to ?? ""),
      plan_ids: Array.isArray(template.plan_ids) ? template.plan_ids : [],
      periods: Array.isArray(template.periods) ? template.periods : [],
      markets: Array.isArray(template.markets) ? template.markets : [],
      is_first_time_only: Boolean(template.is_first_time_only),
      campaign_id: String(template.campaign_id ?? ""),
      is_active: true,
    });
    created.push(row.code);
  }

  await repo.createAudit(
    auditRow(user, {
      action: "coupon.bulk_generated",
      entity_type: "Coupon",
      entity_id: prefix,
      before: null,
      after: { prefix, count: created.length, coupon_type: couponType },
    }),
  );

  return { created, count: created.length };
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
    await requirePermission(createAuthzRepository(base44), user, "coupons", "create");
    const body = await readBody(req);
    const data = await bulkGenerateCoupons(
      createRepository(base44),
      createPermissionGuard(base44, user),
      user,
      body,
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});