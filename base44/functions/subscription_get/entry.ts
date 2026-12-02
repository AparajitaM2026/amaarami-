import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import {
  activeSubscription,
  createBillingRepository,
  nowIso,
  num,
  subscriptionView,
} from "../../shared/billing.ts";

/**
 * subscription_get — one subscription with its events timeline, transactions
 * and invoices, for the admin detail page.
 *
 * Contract: GET /api/v1/admin/subscriptions/{id} → { subscription, account, events, transactions, invoices }
 * Permission: subscriptions.view
 */

// ===== LOGIC (portable) =====
export async function getSubscriptionAdmin(repo, input) {
  const id = String(input?.id ?? "").trim();
  const subscription = id ? await repo.getSubscription(id) : null;
  if (!subscription) throw notFound("Subscription not found.");

  const price = await repo.getPlanPrice(subscription.plan_price_id);
  const plan = price ? await repo.getPlan(price.plan_id) : null;
  const pendingPrice = subscription.pending_plan_price_id
    ? await repo.getPlanPrice(subscription.pending_plan_price_id)
    : null;
  const pendingPlan = pendingPrice ? await repo.getPlan(pendingPrice.plan_id) : null;
  const account = await repo.getAccount(subscription.account_id);
  const owner = account ? await repo.getUser(account.owner_user_id) : null;

  const [events, transactions] = await Promise.all([
    repo.listEvents(subscription.id),
    repo.listTransactionsByAccount(subscription.account_id),
  ]);
  const own = transactions.filter((row) => row.subscription_id === subscription.id);
  const invoices = await repo.listInvoicesByAccount(
    subscription.account_id,
    own.map((row) => row.id),
  );
  const invoiceByTxn = new Map(invoices.map((row) => [row.transaction_id, row]));

  return {
    subscription: subscriptionView(subscription, plan, price),
    pending_plan: plan ? subscriptionView({ ...subscription, plan_price_id: pendingPrice?.id ?? subscription.plan_price_id }, pendingPlan, pendingPrice)?.plan ?? null : null,
    account: account
      ? {
          id: account.id,
          country: account.country ?? "",
          market_code: account.market_code ?? "",
          status: account.status ?? "active",
          email: owner?.email ?? "",
          full_name: owner?.full_name ?? "",
        }
      : null,
    events: events.map((row) => ({
      id: row.id,
      event_type: row.event_type,
      from_status: row.from_status ?? "",
      to_status: row.to_status ?? "",
      source: row.source ?? "system",
      payload: row.payload ?? {},
      created_date: row.created_date ?? nowIso(),
    })),
    transactions: own.map((row) => ({
      id: row.id,
      txn_type: row.txn_type,
      status: row.status,
      amount_minor: num(row.amount_minor),
      tax_minor: num(row.tax_minor),
      currency: row.currency,
      occurred_at: row.occurred_at || row.created_date || "",
      failure_reason: row.failure_reason ?? "",
      is_simulated: row.is_simulated !== false,
      invoice_id: invoiceByTxn.get(row.id)?.id ?? "",
      invoice_no: invoiceByTxn.get(row.id)?.invoice_no ?? "",
    })),
    invoices: invoices.map((row) => ({
      id: row.id,
      invoice_no: row.invoice_no,
      issued_at: row.issued_at ?? row.created_date ?? "",
      total_minor: num(row.total_minor),
      currency: row.currency,
      is_credit_note: Boolean(row.is_credit_note),
    })),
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
    await requirePermission(createAuthzRepository(base44), user, "subscriptions", "view");
    const body = await readBody(req);
    const data = await getSubscriptionAdmin(createRepository(base44), body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});