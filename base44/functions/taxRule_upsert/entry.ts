import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody, validation } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { auditRow, createBillingRepository, num } from "../../shared/billing.ts";

/**
 * taxRule_upsert — one tax rule for one billing company and country. An empty
 * country is the company's default rule.
 *
 * Contract: PUT /api/v1/admin/tax-rules → TaxRule
 * Permission: plans.edit
 */

// ===== LOGIC (portable) =====
export async function upsertTaxRule(repo, user, input) {
  const billingEntityId = String(input?.billing_entity_id ?? "").trim();
  if (!billingEntityId) throw validation("Choose a billing company.");
  const billing = await repo.getBilling(billingEntityId);
  if (!billing) throw notFound("That billing company no longer exists.");
  const taxName = String(input?.tax_name ?? "").trim();
  if (!taxName) throw validation("Enter the tax name.");
  const rate = Math.round(num(input?.rate_bps, -1));
  if (rate < 0 || rate > 10000) throw validation("Enter a rate between 0 and 100%.");
  const country = String(input?.country ?? "").trim().toUpperCase().slice(0, 2);

  const data = {
    billing_entity_id: billing.id,
    country,
    tax_name: taxName.slice(0, 60),
    rate_bps: rate,
    applies_from: String(input?.applies_from ?? ""),
    applies_to: String(input?.applies_to ?? ""),
  };
  const id = String(input?.id ?? "").trim();
  const existing = id ? await repo.getTaxRule(id) : null;
  const saved = existing
    ? await repo.updateTaxRule(existing.id, data)
    : await repo.createTaxRule(data);

  await repo.createAudit(
    auditRow(user, {
      action: existing ? "tax_rule.update" : "tax_rule.create",
      entity_type: "TaxRule",
      entity_id: saved.id,
      before: existing,
      after: saved,
    }),
  );
  return saved;
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createBillingRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    await requirePermission(createAuthzRepository(base44), user, "plans", "edit");
    const body = await readBody(req);
    const data = await upsertTaxRule(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});