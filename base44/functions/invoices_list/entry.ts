import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { createBillingRepository, num, paginate, toMs } from "../../shared/billing.ts";

/**
 * invoices_list — every invoice and credit note with its billing company.
 * Date range, billing company and the simulated flag narrow it.
 *
 * Contract: GET /api/v1/admin/invoices → ListResult<Invoice + billing company>
 * Permission: invoices.view
 */

// ===== LOGIC (portable) =====
export async function listInvoicesAdmin(repo, input) {
  const [invoices, billings] = await Promise.all([
    repo.listInvoices(),
    repo.listBillingEntities(),
  ]);
  const billingById = new Map(billings.map((row) => [row.id, row]));

  let rows = invoices.map((row) => ({
    id: row.id,
    invoice_no: row.invoice_no,
    issued_at: row.issued_at || row.created_date || "",
    customer_name: row.customer_name ?? "",
    customer_email: row.customer_email ?? "",
    customer_country: row.customer_country ?? "",
    line_description: row.line_description ?? "",
    subtotal_minor: num(row.subtotal_minor),
    tax_minor: num(row.tax_minor),
    total_minor: num(row.total_minor),
    currency: row.currency,
    tax_breakdown: row.tax_breakdown ?? {},
    is_credit_note: Boolean(row.is_credit_note),
    is_simulated: row.is_simulated !== false,
    billing_entity_id: row.billing_entity_id,
    billing_legal_name: billingById.get(row.billing_entity_id)?.legal_name ?? "",
  }));

  if (input?.billing_entity_id) {
    rows = rows.filter((row) => row.billing_entity_id === input.billing_entity_id);
  }
  if (input?.credit_notes === true) rows = rows.filter((row) => row.is_credit_note);
  if (input?.credit_notes === false) rows = rows.filter((row) => !row.is_credit_note);
  const from = toMs(input?.from);
  const to = toMs(input?.to);
  if (Number.isFinite(from)) rows = rows.filter((row) => num(toMs(row.issued_at)) >= from);
  if (Number.isFinite(to)) rows = rows.filter((row) => num(toMs(row.issued_at)) <= to);
  if (input?.include_simulated !== true) rows = rows.filter((row) => !row.is_simulated);
  const search = String(input?.search ?? "").trim().toLowerCase();
  if (search) {
    rows = rows.filter(
      (row) =>
        row.invoice_no.toLowerCase().includes(search) ||
        row.customer_email.toLowerCase().includes(search),
    );
  }

  rows.sort((left, right) => num(toMs(right.issued_at)) - num(toMs(left.issued_at)));
  return paginate(rows, { page: input?.page, page_size: input?.page_size ?? 25 });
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
    await requirePermission(createAuthzRepository(base44), user, "invoices", "view");
    const body = await readBody(req);
    const data = await listInvoicesAdmin(createRepository(base44), body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});