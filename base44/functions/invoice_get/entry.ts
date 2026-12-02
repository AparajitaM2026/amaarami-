import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authenticate, failureResponse, forbidden, notFound, readBody } from "../../shared/accounts.ts";
import {
  createAuthzRepository,
  requirePermission,
} from "../../shared/authz.ts";
import {
  createBillingRepository,
  nowIso,
  num,
} from "../../shared/billing.ts";

/**
 * invoice_get — one invoice with its billing company, for the subscriber's
 * printable invoice page and for admins with invoices.view.
 *
 * Contract: GET /api/v1/me/invoices/{id} → { invoice, billing, transaction }
 * Permission: signed_in (own invoice) | invoices.view
 */

// ===== LOGIC (portable) =====
export async function getInvoice(repo, user, input, { canViewAll = false } = {}) {
  const id = String(input?.id ?? "").trim();
  if (!id) throw notFound("Invoice not found.");
  const invoice = await repo.getInvoice(id);
  if (!invoice) throw notFound("Invoice not found.");
  const transaction = await repo.getTransaction(invoice.transaction_id);
  if (!transaction) throw notFound("Invoice not found.");
  if (!canViewAll) {
    const account = await repo.getAccount(transaction.account_id);
    if (!account || account.owner_user_id !== user.id) {
      throw forbidden("That invoice is not on your account.");
    }
  }
  const billing = await repo.getBilling(invoice.billing_entity_id);
  return {
    invoice: {
      id: invoice.id,
      invoice_no: invoice.invoice_no,
      issued_at: invoice.issued_at || invoice.created_date || nowIso(),
      customer_name: invoice.customer_name ?? "",
      customer_email: invoice.customer_email ?? "",
      customer_country: invoice.customer_country ?? "",
      line_description: invoice.line_description ?? "",
      subtotal_minor: num(invoice.subtotal_minor),
      tax_minor: num(invoice.tax_minor),
      total_minor: num(invoice.total_minor),
      currency: invoice.currency,
      tax_breakdown: invoice.tax_breakdown ?? {},
      is_credit_note: Boolean(invoice.is_credit_note),
      is_simulated: invoice.is_simulated !== false,
    },
    billing: billing
      ? {
          legal_name: billing.legal_name,
          address: billing.address ?? "",
          tax_id: billing.tax_id ?? "",
          country: billing.country ?? "",
        }
      : null,
    transaction: {
      id: transaction.id,
      txn_type: transaction.txn_type,
      status: transaction.status,
      amount_minor: num(transaction.amount_minor),
      currency: transaction.currency,
      occurred_at: transaction.occurred_at ?? "",
    },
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
    const user = await authenticate(base44);
    const body = await readBody(req);
    let canViewAll = false;
    try {
      await requirePermission(createAuthzRepository(base44), user, "invoices", "view");
      canViewAll = true;
    } catch {
      canViewAll = false;
    }
    const data = await getInvoice(createRepository(base44), user, body, { canViewAll });
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});