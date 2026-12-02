import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { conflict, failureResponse, readBody, validation } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import {
  MAX_QUALITIES,
  auditRow,
  createBillingRepository,
  nowIso,
  num,
} from "../../shared/billing.ts";

/**
 * plan_upsert — create or edit a plan. Every change is audited.
 *
 * Contract: PUT /api/v1/admin/plans → Plan
 * Permission: plans.edit
 */

// ===== LOGIC (portable) =====
export async function upsertPlan(repo, user, input) {
  const code = String(input?.code ?? "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
  if (!code) throw validation("Enter a plan code.");
  const name = String(input?.name ?? "").trim();
  if (!name) throw validation("Enter a plan name.");
  const data = {
    code,
    name,
    description: String(input?.description ?? "").slice(0, 400),
    tier_rank: Math.max(1, num(input?.tier_rank, 1)),
    max_profiles: Math.max(1, num(input?.max_profiles, 1)),
    max_streams: Math.max(1, num(input?.max_streams, 1)),
    max_devices: Math.max(1, num(input?.max_devices, 1)),
    max_quality: MAX_QUALITIES.includes(input?.max_quality) ? input.max_quality : "hd",
    downloads_allowed: Boolean(input?.downloads_allowed),
    is_active: input?.is_active !== false,
    sort_order: num(input?.sort_order, num(input?.tier_rank, 1)),
    highlight_label: String(input?.highlight_label ?? "").trim().slice(0, 20),
  };

  const id = String(input?.id ?? "").trim();
  const existing = id ? await repo.getPlan(id) : null;
  if (!id) {
    const taken = await repo.findPlanByCode(code);
    if (taken) throw conflict("Another plan already uses that code.");
  }
  const saved = existing
    ? await repo.updatePlan(existing.id, data)
    : await repo.createPlan(data);

  await repo.createAudit(
    auditRow(user, {
      action: existing ? "plan.update" : "plan.create",
      entity_type: "Plan",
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
    const data = await upsertPlan(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});