import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  conflict,
  failureResponse,
  forbidden,
  notFound,
  readBody,
} from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import {
  auditRow,
  createBillingRepository,
  nextInvoiceNumber,
  nowIso,
  num,
} from "../../shared/billing.ts";
import { createPaymentProvider } from "../../shared/paymentSimulator.ts";

/**
 * refund_approve — a second admin approves a refund request. The simulator
 * issues the refund; a refund Transaction and a credit note are produced. The
 * requester may only approve their own request as a Super Admin.
 *
 * Contract: POST /api/v1/admin/refunds/{id}/approve → { refund, invoice_no }
 * Permission: refunds.approve
 */

// ===== LOGIC (portable) =====
export async function approveRefund(repo, user, input) {
  const id = String(input?.refund_id ?? "").trim();
  const refund = id ? await repo.getRefund(id) : null;
  if (!refund) throw notFound("Refund not found.");
  if (refund.status !== "requested") throw conflict("That refund is no longer pending.");

  if (refund.requested_by && refund.requested_by === user?.id) {
    const roles = await repo.userRoleNames(user.id);
    const isSuperAdmin = user?.role === "admin" || roles.includes("Super Admin");
    if (!isSuperAdmin) {
      throw forbidden("Another admin must approve this refund.");
    }
  }

  const transaction = await repo.getTransaction(refund.transaction_id);
  if (!transaction) throw notFound("Transaction not found.");
  const account = await repo.getAccount(transaction.account_id);
  const owner = account ? await repo.getUser(account.owner_user_id) : null;
  const now = nowIso();

  const provider = createPaymentProvider();
  const result = provider.refund({ amount_minor: refund.amount_minor });

  const originalAmount = num(transaction.amount_minor) || 1;
  const tax = Math.round((num(transaction.tax_minor) * num(refund.amount_minor)) / originalAmount);
  const amount = num(refund.amount_minor);

  const refundTxn = await repo.createTransaction({
    account_id: transaction.account_id,
    subscription_id: transaction.subscription_id ?? "",
    billing_entity_id: transaction.billing_entity_id ?? "",
    txn_type: "refund",
    amount_minor: amount,
    tax_minor: tax,
    currency: transaction.currency,
    status: "succeeded",
    provider: "payment_simulator",
    provider_txn_id: result.provider_refund_id,
    failure_reason: "",
    occurred_at: now,
    is_simulated: true,
  });

  const billing = await repo.getBilling(transaction.billing_entity_id);
  let invoiceNo = "";
  if (billing) {
    invoiceNo = await nextInvoiceNumber(repo, billing.id, now);
    await repo.createInvoice({
      transaction_id: refundTxn.id,
      billing_entity_id: billing.id,
      invoice_no: invoiceNo,
      issued_at: now,
      customer_name: owner?.full_name ?? owner?.email ?? "",
      customer_email: owner?.email ?? "",
      customer_country: String(account?.country ?? "").toUpperCase(),
      line_description: "Refund credit note",
      subtotal_minor: amount - tax,
      tax_minor: tax,
      total_minor: amount,
      currency: transaction.currency,
      tax_breakdown: {
        tax_name: "Refund",
        rate_bps: 0,
        amount_minor: tax,
      },
      is_credit_note: true,
      is_simulated: true,
    });
  }

  const updated = await repo.updateRefund(refund.id, {
    status: "processed",
    approved_by: user?.id ?? "",
    provider_refund_id: result.provider_refund_id,
  });
  await repo.createAudit(
    auditRow(user, {
      action: "refund.approve",
      entity_type: "Refund",
      entity_id: refund.id,
      before: { status: refund.status },
      after: { status: updated.status, transaction_id: refundTxn.id, invoice_no: invoiceNo },
    }),
  );

  return {
    refund: { id: updated.id, status: updated.status, amount_minor: amount },
    transaction_id: refundTxn.id,
    invoice_no: invoiceNo,
  };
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
    const data = await approveRefund(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});