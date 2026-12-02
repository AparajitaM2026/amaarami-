import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody, validation } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { auditRow } from "../../shared/billing.ts";
import { CAMPAIGN_STATUSES, createCouponRepository } from "../../shared/coupons.ts";

/**
 * campaign_changeStatus — draft → active → paused → ended. Audited.
 *
 * Contract: POST /api/v1/admin/campaigns/{id}/status
 * Permission: campaigns.edit
 */

// ===== LOGIC (portable) =====
export async function changeCampaignStatus(repo, user, input) {
  const id = String(input?.id ?? "");
  const status = String(input?.status ?? "");
  if (!CAMPAIGN_STATUSES.includes(status)) throw validation("Choose a status.");
  const existing = id ? await repo.getCampaign(id) : null;
  if (!existing) throw notFound("That campaign no longer exists.");

  const saved = await repo.updateCampaign(id, { status });
  await repo.createAudit(
    auditRow(user, {
      action: "campaign.status_changed",
      entity_type: "Campaign",
      entity_id: id,
      before: { status: existing.status },
      after: { status },
    }),
  );
  return { id: saved.id, status: saved.status };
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
    await requirePermission(createAuthzRepository(base44), user, "campaigns", "edit");
    const body = await readBody(req);
    const data = await changeCampaignStatus(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});