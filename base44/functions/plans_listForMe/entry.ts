import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse } from "../../shared/accounts.ts";
import {
  accountForUser,
  activeSubscription,
  createBillingRepository,
  listPlansForMarket,
  num,
  pickTaxRule,
  subscriptionView,
  trialRefused,
} from "../../shared/billing.ts";

/**
 * plans_listForMe — every active plan with the prices for the caller's market,
 * and the tax rule that applies to them. A visitor who is not signed in sees
 * the GLOBAL market in USD.
 *
 * Contract: GET /api/v1/me/plans → { market_code, currency, plans, tax_note, current }
 * Permission: public
 */

// ===== LOGIC (portable) =====
export async function listPlansForMe(repo, user) {
  const account = user?.id ? await accountForUser(repo, user) : null;
  const marketCode = String(account?.market_code || "GLOBAL").toUpperCase();
  const market = await repo.getMarket(marketCode);
  const billingEntityId = market?.billing_entity_id ?? account?.billing_entity_id ?? "";
  const rules = billingEntityId ? await repo.listTaxRulesByEntity(billingEntityId) : [];
  const rule = billingEntityId
    ? pickTaxRule(rules, account?.country ?? "", new Date().toISOString())
    : null;
  const plans = await listPlansForMarket(repo, marketCode);
  const mine = account
    ? await activeSubscription(repo, account.id)
    : { subscription: null, plan: null, price: null };
  // One trial per account: once it is used no card may offer another.
  const settings = account ? await repo.billingSettings() : null;
  const trialAvailable = account
    ? !(await trialRefused(repo, account.id, settings))
    : true;

  return {
    market_code: marketCode,
    currency: market?.currency ?? plans[0]?.prices?.[0]?.currency ?? "USD",
    plans,
    tax_note: rule
      ? {
          tax_name: rule.tax_name,
          rate_bps: num(rule.rate_bps),
          is_tax_inclusive: true,
          // A placeholder rule ("Tax – to be confirmed") is not a real tax yet.
          is_placeholder: /to be confirmed/i.test(String(rule.tax_name ?? "")),
        }
      : null,
    trial_available: trialAvailable,
    current: subscriptionView(mine.subscription, mine.plan, mine.price),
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
    const data = await listPlansForMe(createRepository(base44), user);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});