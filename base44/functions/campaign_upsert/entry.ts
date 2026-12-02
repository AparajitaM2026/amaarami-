import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { conflict, failureResponse, notFound, readBody, validation } from "../../shared/accounts.ts";
import { authzFailure, createPermissionGuard } from "../../shared/authz.ts";
import { auditRow, toMs } from "../../shared/billing.ts";
import { CAMPAIGN_TYPES, createCouponRepository, targetListOf } from "../../shared/coupons.ts";

/**
 * campaign_upsert — create or change one offer campaign. Audited.
 *
 * Contract: PUT /api/v1/admin/campaigns/{id}
 * Permission: campaigns.create (new) / campaigns.edit (existing)
 */

const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,58})[a-z0-9]$/;

export function normalizeCampaignInput(input) {
  const name = String(input?.name ?? "").trim();
  if (!name) throw validation("Give the campaign a name.");
  const campaign_type = String(input?.campaign_type ?? "");
  if (!CAMPAIGN_TYPES.includes(campaign_type)) throw validation("Choose a campaign type.");
  const landing_slug = String(input?.landing_slug ?? "").trim().toLowerCase();
  if (!SLUG_PATTERN.test(landing_slug)) {
    throw validation("A landing slug uses lowercase letters, digits and dashes.");
  }
  const starts_at = String(input?.starts_at ?? "").trim();
  const ends_at = String(input?.ends_at ?? "").trim();
  if (starts_at && ends_at && toMs(ends_at) < toMs(starts_at)) {
    throw validation("The end date is before the start date.");
  }
  const status = ["draft", "active", "paused", "ended"].includes(String(input?.status ?? ""))
    ? String(input.status)
    : "draft";

  return {
    name,
    campaign_type,
    landing_slug,
    headline: String(input?.headline ?? "").trim().slice(0, 160),
    description: String(input?.description ?? "").trim().slice(0, 600),
    starts_at,
    ends_at,
    markets: targetListOf(input?.markets).map((code) => code.toUpperCase()),
    status,
  };
}

// ===== LOGIC (portable) =====
export async function upsertCampaign(repo, guard, user, input) {
  const id = String(input?.id ?? "");
  const existing = id ? await repo.getCampaign(id) : null;
  if (id && !existing) throw notFound("That campaign no longer exists.");
  await guard("campaigns", existing ? "edit" : "create");

  const patch = normalizeCampaignInput(input);
  const duplicate = await repo.findCampaignBySlug(patch.landing_slug);
  if (duplicate && duplicate.id !== id) throw conflict("That landing slug is already used.");

  const saved = existing
    ? await repo.updateCampaign(id, patch)
    : await repo.createCampaign(patch);

  await repo.createAudit(
    auditRow(user, {
      action: existing ? "campaign.updated" : "campaign.created",
      entity_type: "Campaign",
      entity_id: saved.id,
      before: existing,
      after: patch,
    }),
  );

  return { ...saved, markets: targetListOf(saved.markets) };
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
    const data = await upsertCampaign(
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