import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authenticate, failureResponse, readBody } from "../../shared/accounts.ts";
import {
  PAYMENT_METHOD_TYPES,
  PAYMENT_PROVIDER,
  accountForUser,
  createBillingRepository,
} from "../../shared/billing.ts";
import { SIMULATED_METHODS } from "../../shared/paymentSimulator.ts";

/**
 * paymentMethod_update — the simulated card-update screen. Without a
 * method_type it answers the instruments to choose from; with one it replaces
 * the account's saved method. It never asks for or stores a card number.
 *
 * Contract: POST /api/v1/me/payment-method/setup { method_type? }
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function updatePaymentMethod(repo, user, input) {
  const account = await accountForUser(repo, user);
  const methodType = String(input?.method_type ?? "");
  const existing = await repo.findPaymentMethod(account.id);

  if (!methodType) {
    return {
      methods: SIMULATED_METHODS.map((method) => ({
        method_type: method.method_type,
        brand: method.brand,
        last4: method.last4,
        label_key: method.label_key,
      })),
      current: existing
        ? { method_type: existing.method_type, brand: existing.brand ?? "", last4: existing.last4 ?? "" }
        : null,
    };
  }
  if (!PAYMENT_METHOD_TYPES.includes(methodType)) {
    return { methods: SIMULATED_METHODS, current: null };
  }
  const chosen = SIMULATED_METHODS.find((method) => method.method_type === methodType);
  const data = {
    method_type: methodType,
    brand: chosen?.brand ?? methodType,
    last4: chosen?.last4 ?? "",
    provider_method_ref: `pm_${account.id}_${methodType}`,
    provider: PAYMENT_PROVIDER,
    is_default: true,
    is_simulated: true,
    expiry_month: methodType === "card" ? 12 : 0,
    expiry_year: methodType === "card" ? new Date().getUTCFullYear() + 3 : 0,
  };
  const saved = existing
    ? await repo.updatePaymentMethod(existing.id, data)
    : await repo.createPaymentMethod({ account_id: account.id, ...data });

  return {
    current: {
      method_type: saved.method_type,
      brand: saved.brand ?? "",
      last4: saved.last4 ?? "",
      is_simulated: true,
    },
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
    const data = await updatePaymentMethod(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});