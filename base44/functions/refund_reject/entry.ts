import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { conflict, failureResponse, notFound, readBody } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { auditRow, createBillingRepository } from "../../shared/billing.ts";

/**
 * refund_reject — decline a pending refund request.
 *
 * Contract: POST /api/v1/admin/refunds/{id}/reject
 * Permission: refunds.approve
 */

// ===== LOGIC (portable) =====
export async function rejectRefund(repo, user, input) {
  const id = String(input?.refund_id ?? "").trim();
  const refund = id ? await repo.getRefund(id) : null;
  if (!refund) throw notFound("Refund not found.");
  if (refund.status !== "requested") throw conflict("That refund is no longer pending.");
  const updated = await repo.updateRefund(refund.id, {
    status: "rejected",
    approved_by: user?.id ?? "",
  });
  await repo.createAudit(
    auditRow(user, {
      action: "refund.reject",
      entity_type: "Refund",
      entity_id: refund.id,
      before: { status: refund.status },
      after: { status: updated.status, reason: String(input?.reason ?? "") },
    }),
  );
  return { id: updated.id, status: updated.status };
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
    await requirePermission(createAuthzRepository(base44), user, "refunds", "approve");
    const body = await readBody(req);
    const data = await rejectRefund(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});