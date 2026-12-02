import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authenticate, failureResponse } from "../../shared/accounts.ts";
import { createBillingRepository, loadMine } from "../../shared/billing.ts";

/**
 * subscription_getMine — the caller's subscription, its entitlement and saved
 * payment method. This is what the guard, the banner and the Billing tab read.
 *
 * Contract: GET /api/v1/me/subscription → { subscription, entitlement, payment_method }
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function getMine(repo, user) {
  return loadMine(repo, user);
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
    const data = await getMine(createRepository(base44), user);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});