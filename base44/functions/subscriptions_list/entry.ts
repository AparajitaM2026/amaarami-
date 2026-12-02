import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { createBillingRepository, num, paginate } from "../../shared/billing.ts";

/**
 * subscriptions_list — every subscription with its account email, plan, market,
 * status, source and period end. Filters: status, plan, market, source and the
 * simulated flag.
 *
 * Contract: GET /api/v1/admin/subscriptions → ListResult<Subscription + account>
 * Permission: subscriptions.view
 */

// ===== LOGIC (portable) =====
export async function listSubscriptionsAdmin(repo, input) {
  const [subs, accounts, users, prices, plans] = await Promise.all([
    repo.listSubscriptions(),
    repo.listAccounts(),
    repo.listUsers(),
    repo.listPrices(),
    repo.listPlans(),
  ]);
  const accountById = new Map(accounts.map((row) => [row.id, row]));
  const userById = new Map(users.map((row) => [row.id, row]));
  const priceById = new Map(prices.map((row) => [row.id, row]));
  const planById = new Map(plans.map((row) => [row.id, row]));

  const simulatedFilter = String(input?.simulated ?? "include");
  let rows = subs.map((row) => {
    const account = accountById.get(row.account_id);
    const owner = account ? userById.get(account.owner_user_id) : null;
    const price = priceById.get(row.plan_price_id);
    const plan = price ? planById.get(price.plan_id) : null;
    return {
      id: row.id,
      account_id: row.account_id,
      account_email: owner?.email ?? "",
      account_name: owner?.full_name ?? "",
      plan_id: plan?.id ?? "",
      plan_name: plan?.name ?? "",
      plan_code: plan?.code ?? "",
      market_code: price?.market_code ?? "",
      currency: price?.currency ?? "",
      amount_minor: num(price?.amount_minor),
      status: row.status,
      source: row.source ?? "web",
      current_period_end: row.current_period_end ?? "",
      trial_end: row.trial_end ?? "",
      cancel_at_period_end: Boolean(row.cancel_at_period_end),
      is_simulated: row.is_simulated !== false,
      created_date: row.created_date ?? "",
    };
  });

  if (input?.status) rows = rows.filter((row) => row.status === input.status);
  if (input?.plan_id) rows = rows.filter((row) => row.plan_id === input.plan_id);
  if (input?.market_code) rows = rows.filter((row) => row.market_code === input.market_code);
  if (input?.source) rows = rows.filter((row) => row.source === input.source);
  if (simulatedFilter === "exclude") rows = rows.filter((row) => !row.is_simulated);
  if (simulatedFilter === "only") rows = rows.filter((row) => row.is_simulated);
  const search = String(input?.search ?? "").trim().toLowerCase();
  if (search) rows = rows.filter((row) => row.account_email.toLowerCase().includes(search));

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
    await requirePermission(createAuthzRepository(base44), user, "subscriptions", "view");
    const body = await readBody(req);
    const data = await listSubscriptionsAdmin(createRepository(base44), body);
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});