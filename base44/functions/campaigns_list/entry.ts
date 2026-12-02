import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { toMs } from "../../shared/billing.ts";
import { createCouponRepository, targetListOf } from "../../shared/coupons.ts";
import { paginateRows } from "../../shared/subscribers.ts";

/**
 * campaigns_list — every offer campaign with its live code count.
 *
 * Contract: GET /api/v1/admin/campaigns → ListResult<Campaign + coupon_count>
 * Permission: campaigns.view
 */

// ===== LOGIC (portable) =====
export async function listCampaigns(repo, input) {
  const [campaigns, coupons] = await Promise.all([repo.listCampaigns(), repo.listCoupons()]);
  const counts = new Map();
  for (const row of coupons) {
    if (!row.campaign_id) continue;
    counts.set(row.campaign_id, (counts.get(row.campaign_id) ?? 0) + 1);
  }

  let rows = campaigns.map((row) => ({
    id: row.id,
    name: row.name,
    campaign_type: row.campaign_type,
    landing_slug: row.landing_slug,
    headline: row.headline ?? "",
    description: row.description ?? "",
    starts_at: row.starts_at ?? "",
    ends_at: row.ends_at ?? "",
    markets: targetListOf(row.markets),
    status: row.status,
    coupon_count: counts.get(row.id) ?? 0,
    created_date: row.created_date ?? "",
  }));

  if (input?.status) rows = rows.filter((row) => row.status === input.status);
  if (input?.type) rows = rows.filter((row) => row.campaign_type === input.type);
  rows = rows.sort((left, right) => (toMs(right.created_date) || 0) - (toMs(left.created_date) || 0));
  return paginateRows(rows, { page: input?.page, page_size: input?.page_size ?? 50 });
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
    await requirePermission(createAuthzRepository(base44), user, "campaigns", "view");
    const body = await readBody(req);
    const data = await listCampaigns(createRepository(base44), body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});