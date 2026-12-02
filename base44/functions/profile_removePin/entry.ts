import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  failureResponse,
  readBody,
  createAccountsRepository,
  assertPin,
  verifyPinHash,
  forbidden,
  validation,
  findOwnProfile,
} from "../../shared/accounts.ts";

/**
 * profile_removePin — removing a PIN requires the current PIN.
 *
 * Contract: DELETE /api/v1/me/profiles/{id}/pin → { id, pin_set }
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function removePinLogic(repo, user, input) {
  const { profile } = await findOwnProfile(repo, user, String(input?.id ?? ""));
  if (!profile.pin_hash) return { id: profile.id, pin_set: false };

  const currentPin = assertPin(input?.current_pin);
  const matches = await verifyPinHash(profile.pin_hash, currentPin);
  if (!matches) throw validation("That PIN is not correct.");

  await repo.updateProfile(profile.id, {
    pin_hash: "",
    pin_failed_attempts: 0,
    pin_locked_until: null,
  });
  return { id: profile.id, pin_set: false };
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
    const data = await removePinLogic(repo, user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});