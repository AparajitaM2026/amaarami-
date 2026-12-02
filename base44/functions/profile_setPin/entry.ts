import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  failureResponse,
  readBody,
  createAccountsRepository,
  assertPin,
  hashPin,
  findOwnProfile,
} from "../../shared/accounts.ts";

/**
 * profile_setPin — lock a profile with a 4-digit PIN.
 *
 * Contract: PUT /api/v1/me/profiles/{id}/pin → { id, pin_set }
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function setPinLogic(repo, user, input) {
  const { profile } = await findOwnProfile(repo, user, String(input?.id ?? ""));
  const pin = assertPin(input?.pin);
  const pinHash = await hashPin(pin);
  await repo.updateProfile(profile.id, {
    pin_hash: pinHash,
    pin_failed_attempts: 0,
    pin_locked_until: null,
  });
  return { id: profile.id, pin_set: true };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createAccountsRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await authenticate(base44);
    const body = await readBody(req);
    const repo = createRepository(base44);
    const data = await setPinLogic(repo, user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});