import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authenticate, failureResponse, readBody } from "../../shared/accounts.ts";
import {
  accountForUser,
  createBillingRepository,
  nowIso,
  num,
  paginate,
} from "../../shared/billing.ts";

/**
 * billing_history — the caller's charges and refunds, newest first, each with
 * the plan it paid for and the invoice it produced. A free trial has no charge,
 * so it appears once as an information row, never as a ₹0 transaction.
 *
 * Contract: GET /api/v1/me/billing/history → ListResult<TransactionRow>
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function listBillingHistory(repo, user, input) {
  const account = await accountForUser(repo, user);
  const transactions = await repo.listTransactionsByAccount(account.id);
  const invoices = await repo.listInvoicesByAccount(
    account.id,
    transactions.map((row) => row.id),
  );
  const invoiceByTxn = new Map(invoices.map((row) => [row.transaction_id, row]));

  const subscriptions = await repo.listSubscriptionsByAccount(account.id);
  const subById = new Map(subscriptions.map((row) => [row.id, row]));
  const events = (
    await Promise.all(subscriptions.map((row) => repo.listEvents(row.id)))
  ).flat();

  // The subscription event is the row that links a transaction to the price it
  // charged, so the history can name the plan instead of saying "Plan".
  const eventByTxn = new Map();
  for (const event of events) {
    const txnId = String(event?.payload?.transaction_id ?? "");
    if (txnId && event?.payload?.plan_price_id) eventByTxn.set(txnId, event);
  }
  const priceIdByTxn = new Map(
    [...eventByTxn.entries()].map(([txnId, event]) => [txnId, String(event.payload.plan_price_id)]),
  );

  const priceIds = [
    ...new Set(
      [
        ...priceIdByTxn.values(),
        ...subscriptions.map((row) => row.plan_price_id),
      ].filter(Boolean),
    ),
  ];
  const prices = await Promise.all(priceIds.map((id) => repo.getPlanPrice(id)));
  const priceById = new Map(prices.filter(Boolean).map((row) => [row.id, row]));
  const planIds = [...new Set([...priceById.values()].map((row) => row.plan_id).filter(Boolean))];
  const plans = await Promise.all(planIds.map((id) => repo.getPlan(id)));
  const planById = new Map(plans.filter(Boolean).map((row) => [row.id, row]));

  const describe = (row) => {
    if (row.txn_type === "refund") return { kind: "refund", plan_name: "", period: "" };
    const subscriptionPriceId = row.subscription_id
      ? subById.get(row.subscription_id)?.plan_price_id
      : "";
    const priceId = priceIdByTxn.get(row.id) || subscriptionPriceId || "";
    const price = priceById.get(priceId) ?? null;
    return {
      // A plan change is charged as a prorated amount, not a full period.
      kind: eventByTxn.get(row.id)?.event_type === "plan.changed" ? "change" : "charge",
      plan_name: price ? planById.get(price.plan_id)?.name ?? "" : "",
      period: price?.period ?? "",
    };
  };
  const rows = transactions
    // A trial never moves money: a zero-amount charge is not a payment.
    .filter((row) => num(row.amount_minor) > 0)
    .map((row) => {
      const invoice = invoiceByTxn.get(row.id) ?? null;
      const detail = describe(row);
      return {
        id: row.id,
        kind: detail.kind,
        txn_type: row.txn_type,
        status: row.status,
        amount_minor: num(row.amount_minor),
        tax_minor: num(row.tax_minor),
        currency: row.currency,
        plan_name: detail.plan_name,
        period: detail.period,
        occurred_at: row.occurred_at || row.created_date || nowIso(),
        failure_reason: row.failure_reason ?? "",
        is_simulated: row.is_simulated !== false,
        invoice_id: invoice?.id ?? "",
        invoice_no: invoice?.invoice_no ?? "",
        is_credit_note: Boolean(invoice?.is_credit_note),
        trial_end: "",
      };
    });

  // A trial is an event, not a payment: one information row per trial start.
  const trialRows = events
    .filter((event) => event.event_type === "trial.started")
    .map((event) => {
      const subscription = subById.get(event.subscription_id);
      return {
        id: `trial_${event.id}`,
        kind: "trial",
        txn_type: "",
        status: "",
        amount_minor: 0,
        tax_minor: 0,
        currency: "",
        plan_name: "",
        period: "",
        occurred_at: event.created_date || nowIso(),
        failure_reason: "",
        is_simulated: true,
        invoice_id: "",
        invoice_no: "",
        is_credit_note: false,
        trial_end: subscription?.trial_end ?? "",
      };
    });

  const items = [...rows, ...trialRows].sort(
    (left, right) =>
      num(Date.parse(right.occurred_at)) - num(Date.parse(left.occurred_at)),
  );
  return paginate(items, { page: input?.page, page_size: input?.page_size ?? 25 });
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
    const data = await listBillingHistory(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});