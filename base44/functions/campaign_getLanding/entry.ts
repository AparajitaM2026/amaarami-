import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { num, toMs } from "../../shared/billing.ts";
import { createCouponRepository, describeCoupon, targetListOf } from "../../shared/coupons.ts";

/**
 * campaign_getLanding — the public offer page for one campaign slug: headline,
 * copy, its live codes and the plans those codes apply to.
 *
 * Contract: GET /api/v1/offers/{slug} → { found, ended, campaign, coupons }
 * Permission: public
 */

// ===== LOGIC (portable) =====
export async function getCampaignLanding(repo, input) {
  const slug = String(input?.slug ?? "").trim().toLowerCase();
  const campaign = slug ? await repo.findCampaignBySlug(slug) : null;
  if (!campaign) return { found: false, ended: false, campaign: null, coupons: [] };

  const now = new Date().toISOString();
  const nowMs = toMs(now) || Date.now();
  const startsAt = toMs(campaign.starts_at);
  const endsAt = toMs(campaign.ends_at);
  const ended =
    campaign.status !== "active" ||
    (Number.isFinite(startsAt) && nowMs < startsAt) ||
    (Number.isFinite(endsAt) && nowMs > endsAt);

  const view = {
    id: campaign.id,
    name: campaign.name,
    campaign_type: campaign.campaign_type,
    landing_slug: campaign.landing_slug,
    headline: campaign.headline ?? "",
    description: campaign.description ?? "",
    starts_at: campaign.starts_at ?? "",
    ends_at: campaign.ends_at ?? "",
    markets: targetListOf(campaign.markets),
    status: campaign.status,
  };

  if (ended) return { found: true, ended: true, campaign: view, coupons: [] };

  const coupons = await repo.listCoupons();
  const live = coupons
    .filter((row) => row.campaign_id === campaign.id && row.is_active !== false)
    .filter((row) => {
      const from = toMs(row.valid_from);
      const to = toMs(row.valid_to);
      return !(Number.isFinite(from) && nowMs < from) && !(Number.isFinite(to) && nowMs > to);
    })
    .map((row) => ({
      code: row.code,
      coupon_type: row.coupon_type,
      value: num(row.value),
      currency: row.currency ?? "",
      duration_cycles: num(row.duration_cycles),
      description: describeCoupon(row),
      plan_ids: targetListOf(row.plan_ids),
      periods: targetListOf(row.periods),
      markets: targetListOf(row.markets),
    }));

  return { found: true, ended: false, campaign: view, coupons: live };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createCouponRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await readBody(req);
    const data = await getCampaignLanding(createRepository(base44), body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});