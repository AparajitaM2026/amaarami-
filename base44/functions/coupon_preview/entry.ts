import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authenticate, failureResponse, notFound, readBody, validation } from "../../shared/accounts.ts";
import { pickTaxRule, taxFromInclusive } from "../../shared/billing.ts";
import {
  createCouponRepository,
  discountForPrice,
  hadPaidSubscription,
  normalizeCode,
  validateCoupon,
} from "../../shared/coupons.ts";

/**
 * coupon_preview — validate a code against one plan price and return the new
 * totals. The checkout repeats this validation server-side before charging.
 *
 * Contract: POST /api/v1/me/coupons/preview → { valid, reason_code, original_minor, discount_minor, total_minor, tax_minor, … }
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function previewCoupon(repo, user, input) {
  const code = normalizeCode(input?.code);
  const priceId = String(input?.plan_price_id ?? "").trim();
  if (!code) throw validation("Enter a promo code.");
  if (!priceId) throw validation("Choose a plan.");

  const account = await repo.findAccountByOwner(user.id);
  if (!account) throw notFound("Your account could not be found.");

  const price = await repo.getPlanPrice(priceId);
  if (!price) throw notFound("That plan is no longer available.");
  const plan = await repo.getPlan(price.plan_id);
  const [coupons, campaigns, redemptions, transactions] = await Promise.all([
    repo.listCoupons(),
    repo.listCampaigns(),
    repo.listRedemptions(),
    repo.listTransactionsByAccount(account.id),
  ]);

  const result = validateCoupon({
    code,
    coupons,
    campaigns,
    redemptions,
    account,
    price,
    plan,
    hadPaid: hadPaidSubscription(transactions),
    now: new Date().toISOString(),
  });

  const original = Math.round(Number(price.amount_minor) || 0);
  const discount = result.valid ? discountForPrice(result.coupon, original) : 0;
  const total = Math.max(0, original - discount);
  const rules = price.billing_entity_id ? await repo.listTaxRulesByEntity(price.billing_entity_id) : [];
  const rule = pickTaxRule(rules, account.country, new Date().toISOString());
  const tax = taxFromInclusive(total, rule?.rate_bps);

  return {
    valid: result.valid,
    reason_code: result.reason_code,
    reason: result.reason,
    code,
    currency: price.currency,
    plan_price_id: price.id,
    coupon_type: result.coupon?.coupon_type ?? "",
    value: Number(result.coupon?.value ?? 0),
    duration_cycles: result.duration_cycles,
    cycles_remaining: result.cycles_remaining,
    free_days: result.free_days,
    original_minor: original,
    discount_minor: discount,
    total_minor: total,
    tax_minor: tax,
    tax_name: rule?.tax_name ?? "",
    tax_rate_bps: Number(rule?.rate_bps ?? 0),
    description: result.description,
  };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createCouponRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await authenticate(base44);
    const body = await readBody(req);
    const data = await previewCoupon(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});