import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { conflict, failureResponse, notFound, readBody, validation } from "../../shared/accounts.ts";
import { authzFailure, createPermissionGuard, requirePermission } from "../../shared/authz.ts";
import { auditRow, toMs } from "../../shared/billing.ts";
import {
  COUPON_TYPES,
  couponView,
  createCouponRepository,
  isCouponCode,
  normalizeCode,
} from "../../shared/coupons.ts";

/**
 * coupon_upsert — create or change one discount code. Audited.
 *
 * Contract: PUT /api/v1/admin/coupons/{id}
 * Permission: coupons.create (new) / coupons.edit (existing)
 */

const PERIODS = Object.freeze(["monthly", "quarterly", "semi_annual", "annual"]);

function list(value, upper = false) {
  return (Array.isArray(value) ? value : [])
    .map((entry) => String(entry ?? "").trim())
    .filter(Boolean)
    .map((entry) => (upper ? entry.toUpperCase() : entry));
}

/** Validated, normalised coupon fields. */
export function normalizeCouponInput(input, { plans = [] } = {}) {
  const code = normalizeCode(input?.code);
  if (!isCouponCode(code)) {
    throw validation("A code is 4 to 20 letters or digits.");
  }
  const coupon_type = String(input?.coupon_type ?? "");
  if (!COUPON_TYPES.includes(coupon_type)) throw validation("Choose a discount type.");

  const value = Number(input?.value);
  if (!Number.isFinite(value) || value < 0) throw validation("Enter a discount value.");
  if (coupon_type === "percent" && (value < 1 || value > 100)) {
    throw validation("A percentage is between 1 and 100.");
  }
  if (coupon_type === "free_period" && (value < 1 || value > 365)) {
    throw validation("Free days are between 1 and 365.");
  }
  const currency = coupon_type === "fixed" ? String(input?.currency ?? "").trim().toUpperCase() : "";
  if (coupon_type === "fixed" && !currency) throw validation("A fixed discount needs a currency.");

  const valid_from = String(input?.valid_from ?? "").trim();
  const valid_to = String(input?.valid_to ?? "").trim();
  if (valid_from && valid_to && toMs(valid_to) < toMs(valid_from)) {
    throw validation("The end date is before the start date.");
  }

  const planCodes = list(input?.plan_ids);
  const knownPlanCodes = new Set(plans.map((row) => String(row.code ?? "")));
  for (const planCode of planCodes) {
    if (knownPlanCodes.size && !knownPlanCodes.has(planCode)) {
      throw validation(`Unknown plan code: ${planCode}`);
    }
  }
  const periods = list(input?.periods).filter((entry) => PERIODS.includes(entry));

  const duration = Number(input?.duration_cycles);
  const max = Number(input?.max_redemptions);
  const perAccount = Number(input?.per_account_limit);

  return {
    code,
    coupon_type,
    value: Math.round(value),
    currency,
    duration_cycles: Number.isFinite(duration) && duration >= 0 ? Math.round(duration) : 1,
    max_redemptions: Number.isFinite(max) && max > 0 ? Math.round(max) : null,
    per_account_limit: Number.isFinite(perAccount) && perAccount > 0 ? Math.round(perAccount) : 1,
    valid_from,
    valid_to,
    plan_ids: planCodes,
    periods,
    markets: list(input?.markets, true),
    is_first_time_only: Boolean(input?.is_first_time_only),
    campaign_id: String(input?.campaign_id ?? ""),
    is_active: input?.is_active !== false,
  };
}

// ===== LOGIC (portable) =====
export async function upsertCoupon(repo, guard, user, input) {
  const id = String(input?.id ?? "");
  const existing = id ? await repo.getCoupon(id) : null;
  if (id && !existing) throw notFound("That coupon no longer exists.");
  await guard("coupons", existing ? "edit" : "create");

  const plans = await repo.listPlans();
  const patch = normalizeCouponInput(input, { plans });

  const duplicate = await repo.findCouponByCode(patch.code);
  if (duplicate && duplicate.id !== id) throw conflict("That code is already in use.");

  if (patch.campaign_id) {
    const campaign = await repo.getCampaign(patch.campaign_id);
    if (!campaign) throw validation("Choose an existing campaign.");
  }

  const saved = existing
    ? await repo.updateCoupon(id, patch)
    : await repo.createCoupon(patch);

  const campaigns = await repo.listCampaigns();
  const redemptions = await repo.listRedemptionsByCoupon(saved.id);
  await repo.createAudit(
    auditRow(user, {
      action: existing ? "coupon.updated" : "coupon.created",
      entity_type: "Coupon",
      entity_id: saved.id,
      before: existing,
      after: patch,
    }),
  );

  return couponView(saved, {
    campaign: campaigns.find((row) => row.id === saved.campaign_id) ?? null,
    redemptions,
  });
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
    const data = await upsertCoupon(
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

function createPermissionGuardFactory(base44, user) {
  const cache = new Map();
  return (moduleName, action) => {
    const key = `${moduleName}:${action}`;
    if (!cache.has(key)) {
      cache.set(key, requirePermission(createAuthzRepository(base44), user, moduleName, action));
    }
    return cache.get(key);
  };
}