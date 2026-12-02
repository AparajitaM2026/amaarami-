import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  failureResponse,
  readBody,
  createAccountsRepository,
  readNumberSetting,
  verifyPinHash,
  failedPinAttemptPatch,
  pinLockRemaining,
  rateLimited,
  validation,
  findOwnProfile,
} from "../../shared/accounts.ts";

/**
 * profile_verifyPin — unlock a PIN-locked profile. Wrong attempts count towards
 * pin.max_attempts, after which the profile stays locked for pin.lock_minutes.
 *
 * Contract: POST /api/v1/me/profiles/{id}/pin/verify → { verified, failed_attempts, locked_until }
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function verifyPinLogic(repo, user, input) {
  const { profile } = await findOwnProfile(repo, user, String(input?.id ?? ""));
  const maxAttempts = await readNumberSetting(repo, "pin.max_attempts");
  const lockMinutes = await readNumberSetting(repo, "pin.lock_minutes");
  const now = Date.now();

  const remaining = pinLockRemaining(profile, now);
  if (remaining > 0) {
    throw rateLimited("This profile is locked. Try again later.", {
      locked_until: profile.pin_locked_until,
      retry_in_seconds: Math.ceil(remaining / 1000),
    });
  }

  const pin = String(input?.pin ?? "").trim();
  if (!/^\d{4}$/.test(pin)) throw validation("A PIN is exactly 4 digits.");

  if (!profile.pin_hash) {
    return { verified: true, failed_attempts: 0, locked_until: null };
  }

  const matches = await verifyPinHash(profile.pin_hash, pin);
  if (!matches) {
    const { patch, error } = failedPinAttemptPatch(profile, maxAttempts, lockMinutes, now);
    await repo.updateProfile(profile.id, patch);
    throw error;
  }

  await repo.updateProfile(profile.id, { pin_failed_attempts: 0, pin_locked_until: null });
  return { verified: true, failed_attempts: 0, locked_until: null };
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
    const data = await verifyPinLogic(repo, user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});