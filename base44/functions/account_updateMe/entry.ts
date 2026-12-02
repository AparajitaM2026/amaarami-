import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  failureResponse,
  readBody,
  createAccountsRepository,
  validation,
} from "../../shared/accounts.ts";

/**
 * account_updateMe — the subscriber's own name, phone and preferred language.
 *
 * Contract: PATCH /api/v1/me → the updated user
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export function normalizeMeInput(input, current = {}) {
  // A language-only change must not be rejected for a missing name.
  const fullName = String(input?.full_name ?? current?.full_name ?? "").trim();
  if (!fullName) throw validation("Enter your name.");
  if (fullName.length > 80) throw validation("Your name is limited to 80 characters.");
  const phone = String(input?.phone ?? "").trim().slice(0, 30);
  const language = String(input?.preferred_language ?? "en").trim().slice(0, 8) || "en";
  return { full_name: fullName, phone, preferred_language: language };
}

export async function updateMe(repo, user, input) {
  const patch = normalizeMeInput(input, user);
  const updated = await repo.updateUser(user.id, patch);
  return {
    id: updated?.id ?? user.id,
    full_name: updated?.full_name ?? patch.full_name,
    email: user.email,
    phone: updated?.phone ?? patch.phone,
    preferred_language: updated?.preferred_language ?? patch.preferred_language,
  };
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
    const data = await updateMe(repo, user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});