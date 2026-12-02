import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  conflict,
  failureResponse,
  notFound,
  readBody,
  validation,
} from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import {
  auditRow,
  createBillingRepository,
  nowIso,
  num,
} from "../../shared/billing.ts";

/**
 * refund_request — ask for money back on one charge. The amount may never
 * exceed what is still refundable on that transaction.
 *
 * Contract: POST /api/v1/admin/refunds { transaction_id, amount_minor, reason }
 * Permission: refunds.create
 */

// ===== LOGIC (portable) =====
export async function requestRefund(repo, user, input) {
  const txnId = String(input?.transaction_id ?? "").trim();
  const transaction = txnId ? await repo.getTransaction(txnId) : null;
  if (!transaction) throw notFound("Transaction not found.");
  if (transaction.txn_type !== "charge" || transaction.status !== "succeeded") {
    throw conflict("Only a succeeded charge can be refunded.");
  }
  const amount = Math.round(num(input?.amount_minor));
  if (!Number.isFinite(amount) || amount < 1) throw validation("Enter a refund amount.");

  const refunds = (await repo.listRefunds()).filter(
    (row) => row.transaction_id === transaction.id && row.status !== "rejected",
  );
  const already = refunds.reduce((total, row) => total + num(row.amount_minor), 0);
  const remaining = num(transaction.amount_minor) - already;
  if (remaining <= 0) throw conflict("That charge has already been refunded in full.");
  if (amount > remaining) {
    throw conflict("A refund cannot exceed the remaining refundable amount.", {
      remaining_minor: remaining,
    });
  }

  const created = await repo.createRefund({
    transaction_id: transaction.id,
    amount_minor: amount,
    reason: String(input?.reason ?? "").slice(0, 400),
    status: "requested",
    requested_by: user?.id ?? "",
    approved_by: "",
    provider_refund_id: "",
    is_simulated: true,
  });
  await repo.createAudit(
    auditRow(user, {
      action: "refund.request",
      entity_type: "Refund",
      entity_id: created.id,
      after: { transaction_id: transaction.id, amount_minor: amount },
    }),
  );
  return { id: created.id, status: created.status, amount_minor: amount, remaining_minor: remaining - amount };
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
    await requirePermission(createAuthzRepository(base44), user, "refunds", "create");
    const body = await readBody(req);
    const data = await requestRefund(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});