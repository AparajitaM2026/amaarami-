import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody, validation } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, hasPermission, requirePermission } from "../../shared/authz.ts";
import { auditRow, num, nowIso, toMs } from "../../shared/billing.ts";
import { createAnalyticsRepository } from "../../shared/analytics.ts";
import { maskEmail, maskPhone, toCsv } from "../../shared/subscribers.ts";

/**
 * export_create — build a CSV in the backend and hand it back for the browser to
 * download. No public file is stored. Personal columns are masked for callers
 * who may not edit subscribers, and every export writes an ExportJob and an
 * AuditLog entry.
 *
 * Contract: POST /api/v1/admin/exports → { filename, csv, row_count }
 * Permission: exports.export
 */

export const EXPORT_MAX_ROWS = 50000;

const COLUMNS = {
  subscribers: [
    { key: "account_id", header: "account_id" },
    { key: "name", header: "name" },
    { key: "email", header: "email" },
    { key: "phone", header: "phone" },
    { key: "country", header: "country" },
    { key: "market_code", header: "market" },
    { key: "plan_name", header: "plan" },
    { key: "subscription_status", header: "subscription_status" },
    { key: "account_status", header: "account_status" },
    { key: "created_date", header: "created" },
    { key: "last_sign_in", header: "last_sign_in" },
  ],
  subscriptions: [
    { key: "subscription_id", header: "subscription_id" },
    { key: "account_email", header: "account_email" },
    { key: "plan_name", header: "plan" },
    { key: "market_code", header: "market" },
    { key: "currency", header: "currency" },
    { key: "status", header: "status" },
    { key: "source", header: "source" },
    { key: "current_period_end", header: "period_end" },
    { key: "created_date", header: "created" },
  ],
  transactions: [
    { key: "transaction_id", header: "transaction_id" },
    { key: "account_email", header: "account_email" },
    { key: "txn_type", header: "type" },
    { key: "amount_minor", header: "amount_minor" },
    { key: "currency", header: "currency" },
    { key: "status", header: "status" },
    { key: "occurred_at", header: "occurred_at" },
    { key: "is_simulated", header: "is_simulated" },
  ],
  invoices: [
    { key: "invoice_no", header: "invoice_no" },
    { key: "customer_name", header: "customer_name" },
    { key: "customer_email", header: "customer_email" },
    { key: "total_minor", header: "total_minor" },
    { key: "tax_minor", header: "tax_minor" },
    { key: "currency", header: "currency" },
    { key: "issued_at", header: "issued_at" },
  ],
  titles: [
    { key: "title_id", header: "title_id" },
    { key: "name", header: "name" },
    { key: "type", header: "type" },
    { key: "status", header: "status" },
    { key: "release_year", header: "release_year" },
    { key: "publish_at", header: "publish_at" },
  ],
  title_stats: [
    { key: "stat_date", header: "stat_date" },
    { key: "title_id", header: "title_id" },
    { key: "title_name", header: "title_name" },
    { key: "plays", header: "plays" },
    { key: "unique_profiles", header: "unique_profiles" },
    { key: "watch_seconds", header: "watch_seconds" },
    { key: "completions", header: "completions" },
  ],
};

export const EXPORT_ENTITIES = Object.freeze(Object.keys(COLUMNS));

function withinRange(iso, filters) {
  const time = toMs(iso);
  if (!Number.isFinite(time)) return true;
  const from = toMs(filters?.from);
  const to = toMs(filters?.to);
  if (Number.isFinite(from) && time < from) return false;
  if (Number.isFinite(to) && time > to + 24 * 60 * 60 * 1000) return false;
  return true;
}

/** The rows of one export, already masked where required. */
async function collectRows(repo, entity, filters, { masks }) {
  const [accounts, users, subscriptions, prices, plans, invoices, transactions] = await Promise.all([
    repo.listAccounts(),
    repo.listUsers(),
    repo.listSubscriptions(),
    repo.listPrices(),
    repo.listPlans(),
    repo.listInvoices(),
    repo.listTransactions(),
  ]);
  const userById = new Map(users.map((row) => [row.id, row]));
  const accountById = new Map(accounts.map((row) => [row.id, row]));
  const priceById = new Map(prices.map((row) => [row.id, row]));
  const planById = new Map(plans.map((row) => [row.id, row]));
  const emailFor = (accountId) => {
    const account = accountById.get(accountId);
    const owner = account ? userById.get(account.owner_user_id) : null;
    const email = owner?.email ?? "";
    return masks ? maskEmail(email) : email;
  };
  const marketOf = (accountId) => accountById.get(accountId)?.market_code ?? "";
  const planOf = (subscription) => {
    const price = subscription ? priceById.get(subscription.plan_price_id) : null;
    return price ? planById.get(price.plan_id)?.name ?? price.plan_id : "";
  };

  if (entity === "subscribers") {
    const subsByAccount = new Map();
    for (const row of subscriptions) {
      if (!subsByAccount.has(row.account_id)) subsByAccount.set(row.account_id, []);
      subsByAccount.get(row.account_id).push(row);
    }
    return accounts
      .filter((row) => withinRange(row.created_date, filters))
      .filter((row) => !filters?.market_code || row.market_code === filters.market_code)
      .map((account) => {
        const owner = userById.get(account.owner_user_id);
        const subscription = (subsByAccount.get(account.id) ?? [])[0] ?? null;
        return {
          account_id: account.id,
          name: masks ? "***" : owner?.full_name ?? "",
          email: masks ? maskEmail(owner?.email) : owner?.email ?? "",
          phone: masks ? maskPhone(owner?.phone) : owner?.phone ?? "",
          country: account.country ?? "",
          market_code: account.market_code ?? "",
          plan_name: planOf(subscription),
          subscription_status: subscription?.status ?? "none",
          account_status: account.status ?? "active",
          created_date: account.created_date ?? "",
          last_sign_in: owner?.last_login ?? "",
        };
      });
  }

  if (entity === "subscriptions") {
    return subscriptions
      .filter((row) => withinRange(row.created_date, filters))
      .filter((row) => !filters?.status || row.status === filters.status)
      .filter((row) => !filters?.market_code || marketOf(row.account_id) === filters.market_code)
      .map((row) => {
        const price = priceById.get(row.plan_price_id);
        return {
          subscription_id: row.id,
          account_email: emailFor(row.account_id),
          plan_name: planOf(row),
          market_code: price?.market_code ?? marketOf(row.account_id),
          currency: price?.currency ?? "",
          status: row.status,
          source: row.source ?? "web",
          current_period_end: row.current_period_end ?? "",
          created_date: row.created_date ?? "",
        };
      });
  }

  if (entity === "transactions") {
    return transactions
      .filter((row) => withinRange(row.occurred_at || row.created_date, filters))
      .filter((row) => !filters?.status || row.status === filters.status)
      .map((row) => ({
        transaction_id: row.id,
        account_email: emailFor(row.account_id),
        txn_type: row.txn_type,
        amount_minor: num(row.amount_minor),
        currency: row.currency,
        status: row.status,
        occurred_at: row.occurred_at ?? row.created_date ?? "",
        is_simulated: row.is_simulated !== false,
      }));
  }

  if (entity === "invoices") {
    return invoices
      .filter((row) => withinRange(row.issued_at, filters))
      .map((row) => ({
        invoice_no: row.invoice_no,
        customer_name: row.customer_name ?? "",
        customer_email: masks ? maskEmail(row.customer_email) : row.customer_email ?? "",
        total_minor: num(row.total_minor),
        tax_minor: num(row.tax_minor),
        currency: row.currency,
        issued_at: row.issued_at ?? "",
      }));
  }

  if (entity === "titles") {
    const titles = await repo.listTitles();
    return titles
      .filter((row) => !filters?.status || row.status === filters.status)
      .map((row) => ({
        title_id: row.id,
        name: row.original_title ?? "",
        type: row.type ?? "",
        status: row.status ?? "",
        release_year: row.release_year ?? "",
        publish_at: row.publish_at ?? "",
      }));
  }

  const from = String(filters?.from ?? "").slice(0, 10) || "1970-01-01";
  const to = String(filters?.to ?? "").slice(0, 10) || nowIso().slice(0, 10);
  const [stats, titles] = await Promise.all([repo.listTitleStats(from, to), repo.listTitles()]);
  const titleById = new Map(titles.map((row) => [row.id, row]));
  return stats.map((row) => ({
    stat_date: row.stat_date,
    title_id: row.title_id,
    title_name: titleById.get(row.title_id)?.original_title ?? "",
    plays: num(row.plays),
    unique_profiles: num(row.unique_profiles),
    watch_seconds: num(row.watch_seconds),
    completions: num(row.completions),
  }));
}

// ===== LOGIC (portable) =====
export async function createExport(repo, user, input, { masks = true } = {}) {
  const entity = String(input?.entity_name ?? "");
  if (!EXPORT_ENTITIES.includes(entity)) throw validation("Choose what to export.");
  const filters = input?.filters && typeof input.filters === "object" ? input.filters : {};
  const now = nowIso();

  const job = await repo.createExportJob({
    requested_by: user.id,
    entity_name: entity,
    filters,
    row_count: 0,
    status: "queued",
    completed_at: "",
  });

  try {
    const all = await collectRows(repo, entity, filters, { masks });
    const rows = all.slice(0, EXPORT_MAX_ROWS);
    const csv = toCsv(COLUMNS[entity], rows);
    const filename = `${entity}-${now.slice(0, 10)}.csv`;

    await repo.updateExportJob(job.id, {
      row_count: rows.length,
      status: "completed",
      completed_at: now,
    });
    await repo.createAudit(
      auditRow(user, {
        action: "export.created",
        entity_type: "ExportJob",
        entity_id: job.id,
        before: null,
        after: { entity_name: entity, filters, row_count: rows.length, export_id: job.id },
      }),
    );

    return { export_id: job.id, entity_name: entity, filename, csv, row_count: rows.length };
  } catch (error) {
    await repo.updateExportJob(job.id, { status: "failed", completed_at: now });
    throw error;
  }
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createAnalyticsRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    await requirePermission(createAuthzRepository(base44), user, "exports", "export");
    const masks = !(await hasPermission(createAuthzRepository(base44), user, "subscribers", "edit"));
    const body = await readBody(req);
    const data = await createExport(createRepository(base44), user, body, { masks });
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});