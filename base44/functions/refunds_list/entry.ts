import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { createBillingRepository, num, paginate } from "../../shared/billing.ts";

/**
 * refunds_list — the refund queue: every request with its transaction, account
 * and the admin who raised it.
 *
 * Contract: GET /api/v1/admin/refunds → ListResult<Refund + transaction>
 * Permission: refunds.view
 */

// ===== LOGIC (portable) =====
export async function listRefundsAdmin(repo, input) {
  const [refunds, txns, accounts, users] = await Promise.all([
    repo.listRefunds(),
    repo.listTransactions(),
    repo.listAccounts(),
    repo.listUsers(),
  ]);
  const txnById = new Map(txns.map((row) => [row.id, row]));
  const accountById = new Map(accounts.map((row) => [row.id, row]));
  const userById = new Map(users.map((row) => [row.id, row]));

  let rows = refunds.map((row) => {
    const txn = txnById.get(row.transaction_id);
    const account = txn ? accountById.get(txn.account_id) : null;
    const owner = account ? userById.get(account.owner_user_id) : null;
    const requester = userById.get(row.requested_by);
    return {
      id: row.id,
      transaction_id: row.transaction_id,
      amount_minor: num(row.amount_minor),
      currency: txn?.currency ?? "",
      reason: row.reason ?? "",
      status: row.status,
      requested_by: row.requested_by ?? "",
      requested_by_email: requester?.email ?? "",
      approved_by: row.approved_by ?? "",
      provider_refund_id: row.provider_refund_id ?? "",
      is_simulated: row.is_simulated !== false,
      created_date: row.created_date ?? "",
      account_email: owner?.email ?? "",
      charge_amount_minor: num(txn?.amount_minor),
      charge_occurred_at: txn?.occurred_at ?? "",
    };
  });

  if (input?.status) rows = rows.filter((row) => row.status === input.status);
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
    await requirePermission(createAuthzRepository(base44), user, "refunds", "view");
    const body = await readBody(req);
    const data = await listRefundsAdmin(createRepository(base44), body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});