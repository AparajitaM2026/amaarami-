import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createAuthzRepository, isOwner, requirePermission } from "../../shared/authz.ts";
import { authzFailure } from "../../shared/authz.ts";
import {
  createSubscriberRepository,
  matchesSubscriberFilters,
  paginateRows,
  primarySubscription,
  subscriberRow,
} from "../../shared/subscribers.ts";

/**
 * subscribers_list — accounts with their owner, plan and subscription state.
 * Email and phone are masked unless the caller may edit subscribers.
 *
 * Contract: GET /api/v1/admin/subscribers → ListResult<subscriber row>
 * Permission: subscribers.view
 */

// ===== LOGIC (portable) =====
export async function listSubscribers(repo, input, { masks = true } = {}) {
  const [accounts, users, subscriptions, prices, plans] = await Promise.all([
    repo.listAccounts(),
    repo.listUsers(),
    repo.listSubscriptions(),
    repo.listPrices(),
    repo.listPlans(),
  ]);
  const userById = new Map(users.map((row) => [row.id, row]));
  const priceById = new Map(prices.map((row) => [row.id, row]));
  const planById = new Map(plans.map((row) => [row.id, row]));
  const subsByAccount = new Map();
  for (const row of subscriptions) {
    if (!subsByAccount.has(row.account_id)) subsByAccount.set(row.account_id, []);
    subsByAccount.get(row.account_id).push(row);
  }

  // A merged duplicate is history, never a row in the subscriber list.
  const rows = accounts
    .filter((account) => (account.status ?? "active") !== "merged")
    .map((account) => {
    const subscription = primarySubscription(subsByAccount.get(account.id) ?? []);
    const price = subscription ? priceById.get(subscription.plan_price_id) ?? null : null;
    const plan = price ? planById.get(price.plan_id) ?? null : null;
    return subscriberRow({
      account,
      user: userById.get(account.owner_user_id) ?? null,
      subscription,
      plan,
      price,
      masks,
    });
  });

  const filtered = rows
    .filter((row) => matchesSubscriberFilters(row, input ?? {}))
    .sort((left, right) => String(right.created_date).localeCompare(String(left.created_date)));

  return paginateRows(filtered, { page: input?.page, page_size: input?.page_size ?? 25 });
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createSubscriberRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    await requirePermission(createAuthzRepository(base44), user, "subscribers", "view");
    // Only the Super Admin sees personal data unmasked on the list.
    const masks = !isOwner(user);
    const body = await readBody(req);
    const data = await listSubscribers(createRepository(base44), body, { masks });
    return Response.json({ ok: true, data: { ...data, masked: masks } });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});