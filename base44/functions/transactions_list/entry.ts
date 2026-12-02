import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { createBillingRepository, num, paginate, toMs } from "../../shared/billing.ts";

/**
 * transactions_list — every charge and refund with its account, billing
 * company and invoice. A date range, status, market and the simulated flag
 * narrow it; simulated rows are hidden unless include_simulated is set.
 *
 * Contract: GET /api/v1/admin/transactions → ListResult<Transaction + account>
 * Permission: transactions.view
 */

// ===== LOGIC (portable) =====
export async function listTransactionsAdmin(repo, input) {
  const [txns, accounts, users, billings, markets, invoices] = await Promise.all([
    repo.listTransactions(),
    repo.listAccounts(),
    repo.listUsers(),
    repo.listBillingEntities(),
    repo.listMarkets(),
    repo.listInvoices(),
  ]);
  const accountById = new Map(accounts.map((row) => [row.id, row]));
  const userById = new Map(users.map((row) => [row.id, row]));
  const billingById = new Map(billings.map((row) => [row.id, row]));
  const marketByBilling = new Map(markets.map((row) => [row.billing_entity_id, row]));
  const invoiceByTxn = new Map(invoices.map((row) => [row.transaction_id, row]));

  // A trial moves no money: a zero-amount charge is never a payment row.
  let rows = txns
    .filter((row) => num(row.amount_minor) > 0)
    .map((row) => {
    const account = accountById.get(row.account_id);
    const owner = account ? userById.get(account.owner_user_id) : null;
    const market = marketByBilling.get(row.billing_entity_id);
    const invoice = invoiceByTxn.get(row.id);
    return {
      id: row.id,
      account_id: row.account_id,
      account_email: owner?.email ?? "",
      txn_type: row.txn_type,
      status: row.status,
      amount_minor: num(row.amount_minor),
      tax_minor: num(row.tax_minor),
      currency: row.currency,
      provider: row.provider ?? "payment_simulator",
      failure_reason: row.failure_reason ?? "",
      occurred_at: row.occurred_at || row.created_date || "",
      billing_entity_id: row.billing_entity_id ?? "",
      billing_legal_name: billingById.get(row.billing_entity_id)?.legal_name ?? "",
      market_code: market?.code ?? "",
      is_simulated: row.is_simulated !== false,
      invoice_id: invoice?.id ?? "",
      invoice_no: invoice?.invoice_no ?? "",
    };
  });

  if (input?.status) rows = rows.filter((row) => row.status === input.status);
  if (input?.txn_type) rows = rows.filter((row) => row.txn_type === input.txn_type);
  if (input?.market_code) rows = rows.filter((row) => row.market_code === input.market_code);
  if (input?.billing_entity_id) {
    rows = rows.filter((row) => row.billing_entity_id === input.billing_entity_id);
  }
  const from = toMs(input?.from);
  const to = toMs(input?.to);
  if (Number.isFinite(from)) rows = rows.filter((row) => num(toMs(row.occurred_at)) >= from);
  if (Number.isFinite(to)) rows = rows.filter((row) => num(toMs(row.occurred_at)) <= to);
  if (input?.include_simulated !== true) rows = rows.filter((row) => !row.is_simulated);
  const search = String(input?.search ?? "").trim().toLowerCase();
  if (search) rows = rows.filter((row) => row.account_email.toLowerCase().includes(search));

  rows.sort((left, right) => num(toMs(right.occurred_at)) - num(toMs(left.occurred_at)));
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
    await requirePermission(createAuthzRepository(base44), user, "transactions", "view");
    const body = await readBody(req);
    const data = await listTransactionsAdmin(createRepository(base44), body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});