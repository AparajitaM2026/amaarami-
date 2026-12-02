import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authenticate, failureResponse, notFound, readBody, validation } from "../../shared/accounts.ts";
import {
  TRIAL_CHECKOUT_ID,
  accountForUser,
  createBillingRepository,
  num,
} from "../../shared/billing.ts";
import { SIMULATED_METHODS } from "../../shared/paymentSimulator.ts";

/**
 * checkout_get — everything the simulated payment page shows: the amount, the
 * currency, the billing company and the simulated instruments. Readable only by
 * the account that owns the pending charge.
 *
 * Contract: GET /api/v1/me/checkout/{checkout_id}?plan_price_id=
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function getCheckout(repo, user, input) {
  const checkoutId = String(input?.checkout_id ?? "").trim();
  if (!checkoutId) throw validation("Which checkout?");
  const account = await accountForUser(repo, user);
  const price = await repo.getPlanPrice(String(input?.plan_price_id ?? ""));
  if (!price) throw notFound("That plan is no longer available.");
  const plan = await repo.getPlan(price.plan_id);

  // A free trial has no charge, so its pay step is keyed on TRIAL_CHECKOUT_ID
  // instead of a transaction.
  const trialCheckout = checkoutId === TRIAL_CHECKOUT_ID;
  let transaction = null;
  if (!trialCheckout) {
    transaction = await repo.getTransaction(checkoutId);
    if (!transaction || transaction.account_id !== account.id) throw notFound("Checkout not found.");
  }
  const billingEntityId =
    transaction?.billing_entity_id || price.billing_entity_id || account.billing_entity_id || "";
  const billing = await repo.getBilling(billingEntityId);
  const trial = trialCheckout;

  return {
    checkout_id: trialCheckout ? TRIAL_CHECKOUT_ID : transaction.id,
    plan_price_id: price.id,
    plan_name: plan?.name ?? "",
    period: price.period,
    amount_minor: trial ? 0 : num(transaction.amount_minor),
    currency: price.currency,
    status: trial ? "pending" : transaction.status,
    trial,
    trial_days: trial ? num(price.trial_days) : 0,
    next_charge_minor: num(price.amount_minor),
    billing_company: billing
      ? {
          legal_name: billing.legal_name,
          address: billing.address ?? "",
          tax_id: billing.tax_id ?? "",
          country: billing.country ?? "",
        }
      : null,
    methods: SIMULATED_METHODS.map((method) => ({
      method_type: method.method_type,
      brand: method.brand,
      last4: method.last4,
      label_key: method.label_key,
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
    const user = await authenticate(base44);
    const body = await readBody(req);
    const data = await getCheckout(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});