import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { couponStatus, couponView, createCouponRepository } from "../../shared/coupons.ts";
import { paginateRows } from "../../shared/subscribers.ts";

/**
 * coupons_list — every discount code with its campaign, usage and status.
 *
 * Contract: GET /api/v1/admin/coupons → ListResult<Coupon + usage>
 * Permission: coupons.view
 */

// ===== LOGIC (portable) =====
export async function listCoupons(repo, input) {
  const [coupons, campaigns, redemptions] = await Promise.all([
    repo.listCoupons(),
    repo.listCampaigns(),
    repo.listRedemptions(),
  ]);
  const campaignById = new Map(campaigns.map((row) => [row.id, row]));
  const now = new Date().toISOString();

  let rows = coupons.map((row) => {
    const view = couponView(row, {
      campaign: campaignById.get(row.campaign_id) ?? null,
      redemptions,
    });
    return { ...view, status: couponStatus(row, now) };
  });

  if (input?.campaign_id) rows = rows.filter((row) => row.campaign_id === input.campaign_id);
  if (input?.type) rows = rows.filter((row) => row.coupon_type === input.type);
  if (input?.status) rows = rows.filter((row) => row.status === input.status);
  const search = String(input?.search ?? "").trim().toUpperCase();
  if (search) rows = rows.filter((row) => row.code.includes(search));

  const sorted = rows.sort((left, right) => right.created_date.localeCompare(left.created_date));
  return paginateRows(sorted, { page: input?.page, page_size: input?.page_size ?? 50 });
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
    const data = await listCoupons(createRepository(base44), body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});