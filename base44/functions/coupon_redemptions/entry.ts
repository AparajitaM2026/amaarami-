import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { num, toMs } from "../../shared/billing.ts";
import { createCouponRepository } from "../../shared/coupons.ts";
import { paginateRows } from "../../shared/subscribers.ts";

/**
 * coupon_redemptions — who used one code, when and for how much.
 *
 * Contract: GET /api/v1/admin/coupons/{id}/redemptions → ListResult<CouponRedemption + account>
 * Permission: coupons.view
 */

// ===== LOGIC (portable) =====
export async function listRedemptions(repo, input) {
  const couponId = String(input?.coupon_id ?? "");
  const coupon = couponId ? await repo.getCoupon(couponId) : null;
  if (!coupon) throw notFound("That coupon no longer exists.");

  const rows = await repo.listRedemptionsByCoupon(couponId);
  const accounts = await repo.listAccounts();
  const users = await repo.listUsers();
  const accountById = new Map(accounts.map((row) => [row.id, row]));
  const userById = new Map(users.map((row) => [row.id, row]));

  const items = rows
    .sort((left, right) => (toMs(right.redeemed_at) || 0) - (toMs(left.redeemed_at) || 0))
    .map((row) => {
      const account = accountById.get(row.account_id) ?? null;
      const owner = account ? userById.get(account.owner_user_id) : null;
      return {
        id: row.id,
        account_id: row.account_id,
        account_email: owner?.email ?? "",
        subscription_id: row.subscription_id ?? "",
        discount_minor: num(row.discount_minor),
        currency: row.currency ?? "",
        cycles_remaining: num(row.cycles_remaining),
        redeemed_at: row.redeemed_at ?? row.created_date ?? "",
      };
    });

  return {
    coupon: { id: coupon.id, code: coupon.code, coupon_type: coupon.coupon_type },
    ...paginateRows(items, { page: input?.page, page_size: input?.page_size ?? 25 }),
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
    const user = await base44.auth.me().catch(() => null);
    await requirePermission(createAuthzRepository(base44), user, "coupons", "view");
    const body = await readBody(req);
    const data = await listRedemptions(createRepository(base44), body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});