import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody, validation } from "../../shared/accounts.ts";
import {
  authzFailure,
  createAuthzRepository,
  hasPermission,
  isOwner,
  requirePermission,
} from "../../shared/authz.ts";
import { auditRow, num, subscriptionView, toMs } from "../../shared/billing.ts";
import {
  createSubscriberRepository,
  maskEmail,
  maskName,
  maskPhone,
  primarySubscription,
} from "../../shared/subscribers.ts";

/**
 * subscriber_get — one account with everything support needs, in tabs.
 * A Support Agent sees masked personal data and may reveal this one record with
 * a reason; the reveal is audited.
 *
 * Contract: GET /api/v1/admin/subscribers/{id}?reveal=&reason=
 * Permission: subscribers.view (reveal: subscribers.edit or a recorded reason)
 */

// ===== LOGIC (portable) =====
export async function getSubscriber(repo, user, input, { canEdit = false, fullPii = false } = {}) {
  const accountId = String(input?.account_id ?? "");
  const account = accountId ? await repo.getAccount(accountId) : null;
  if (!account) throw notFound("That account no longer exists.");

  const [owner, profiles, devices, subscriptions, prices, plans, billingEntities, dataRequests, notes] =
    await Promise.all([
      repo.getUser(account.owner_user_id),
      repo.listProfilesByAccount(account.id),
      repo.listDevicesByAccount(account.id),
      repo.listSubscriptionsByAccount(account.id),
      repo.listPrices(),
      repo.listPlans(),
      repo.listBillingEntities(),
      repo.listDataRequests(),
      repo.listNotesByAccount(account.id),
    ]);

  const reveal = input?.reveal === true && !fullPii;
  if (reveal) {
    const reason = String(input?.reason ?? "").trim();
    if (reason.length < 3) throw validation("Give a reason for revealing this record.");
    await repo.createAudit(
      auditRow(user, {
        action: "subscriber.revealed",
        entity_type: "Account",
        entity_id: account.id,
        before: null,
        after: { reason: reason.slice(0, 400) },
      }),
    );
  }
  const masks = !fullPii && !reveal;

  const priceById = new Map(prices.map((row) => [row.id, row]));
  const planById = new Map(plans.map((row) => [row.id, row]));
  const subscription = primarySubscription(subscriptions);
  const price = subscription ? priceById.get(subscription.plan_price_id) ?? null : null;
  const plan = price ? planById.get(price.plan_id) ?? null : null;
  const events = subscription ? await repo.listEventsBySubscription(subscription.id) : [];
  const transactions = await repo.listTransactionsByAccount(account.id);
  const invoicesAll = await repo.listInvoices();
  const refunds = await repo.listRefunds();
  const sessions = await repo.listSessionsByAccount(account.id);
  const titles = await repo.listTitles();
  const titleById = new Map(titles.map((row) => [row.id, row]));

  const invoiceByTxn = new Map(
    invoicesAll.filter((row) => row.transaction_id).map((row) => [row.transaction_id, row]),
  );
  const txnIds = new Set(transactions.map((row) => row.id));
  const last30 = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const recentSessions = sessions.filter((row) => (toMs(row.started_at) || 0) >= last30);

  const watched = new Map();
  for (const profile of profiles) {
    const progress = await repo.listProgressByProfile(profile.id);
    for (const row of progress) {
      const current = watched.get(row.title_id) ?? { seconds: 0, last: "" };
      current.seconds += num(row.position_sec);
      const at = row.last_watched_at ?? "";
      if (!current.last || String(at) > String(current.last)) current.last = at;
      watched.set(row.title_id, current);
    }
  }

  return {
    can_edit: canEdit,
    can_reveal: masks,
    revealed: masks === false && !fullPii,
    account: {
      id: account.id,
      country: account.country ?? "",
      market_code: account.market_code ?? "",
      currency: account.currency ?? "",
      status: account.status ?? "active",
      created_date: account.created_date ?? "",
      billing_entity: billingEntities.find((row) => row.id === account.billing_entity_id)?.legal_name ?? "",
    },
    user: {
      id: owner?.id ?? "",
      name: masks ? maskName(owner?.full_name) : owner?.full_name ?? "",
      email: masks ? maskEmail(owner?.email) : owner?.email ?? "",
      phone: masks ? maskPhone(owner?.phone) : owner?.phone ?? "",
      last_sign_in: owner?.last_login ?? owner?.updated_date ?? "",
    },
    profiles: profiles.map((row) => ({
      id: row.id,
      name: row.name,
      is_kids: Boolean(row.is_kids),
      ui_language: row.ui_language ?? "en",
      created_date: row.created_date ?? "",
    })),
    devices: devices.map((row) => ({
      id: row.id,
      device_name: row.device_name ?? "",
      device_type: row.device_type ?? "other",
      platform: row.platform ?? "",
      status: row.status ?? "active",
      last_seen_at: row.last_seen_at ?? "",
      last_country: row.last_country ?? "",
    })),
    subscription: subscription
      ? {
          ...subscriptionView(subscription, plan, price),
          events: events.map((row) => ({
            id: row.id,
            event_type: row.event_type,
            from_status: row.from_status ?? "",
            to_status: row.to_status ?? "",
            source: row.source,
            created_date: row.created_date ?? "",
          })),
        }
      : null,
    payments: {
      transactions: transactions.map((row) => ({
        id: row.id,
        txn_type: row.txn_type,
        amount_minor: num(row.amount_minor),
        currency: row.currency,
        status: row.status,
        occurred_at: row.occurred_at ?? row.created_date ?? "",
        is_simulated: row.is_simulated !== false,
        invoice_id: invoiceByTxn.get(row.id)?.id ?? "",
        invoice_no: invoiceByTxn.get(row.id)?.invoice_no ?? "",
        refunded_minor: refunds
          .filter((refund) => refund.transaction_id === row.id && refund.status !== "rejected")
          .reduce((total, refund) => total + num(refund.amount_minor), 0),
      })),
      can_refund: true,
    },
    activity: {
      sessions_30d: recentSessions.length,
      watch_hours_30d:
        Math.round(
          ([...watched.values()].reduce((total, row) => total + row.seconds, 0) / 3600) * 10,
        ) / 10,
      last_watched_at: [...watched.values()].map((row) => row.last).sort().pop() ?? "",
      titles: [...watched.entries()].slice(0, 10).map(([titleId, row]) => ({
        title_id: titleId,
        name: titleById.get(titleId)?.original_title ?? titleId,
        minutes: Math.round(num(row.seconds) / 60),
        last_watched_at: row.last,
      })),
    },
    notes: notes.map((row) => ({
      id: row.id,
      body: row.body,
      author_user_id: row.author_user_id ?? "",
      author_name: row.author_name ?? "",
      created_date: row.created_date ?? "",
    })),
    data_requests: dataRequests
      .filter((row) => row.user_id === owner?.id)
      .map((row) => ({
        id: row.id,
        request_type: row.request_type,
        status: row.status,
        due_at: row.due_at ?? "",
        created_date: row.created_date ?? "",
      })),
    transaction_ids: [...txnIds].slice(0, 1),
  };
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
    const canEdit = await hasPermission(createAuthzRepository(base44), user, "subscribers", "edit");
    const body = await readBody(req);
    const data = await getSubscriber(createRepository(base44), user, body, {
      canEdit,
      // Unmasked personal data is the Super Admin's alone; every other role
      // (and a Super Admin viewing as one) sees masked data and reveals with a reason.
      fullPii: isOwner(user),
    });
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});