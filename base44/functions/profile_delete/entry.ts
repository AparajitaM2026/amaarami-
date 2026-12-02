import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  failureResponse,
  readBody,
  createAccountsRepository,
  auditEntry,
  forbidden,
  findOwnProfile,
} from "../../shared/accounts.ts";

/**
 * profile_delete — soft delete. The primary profile cannot be deleted.
 *
 * Contract: DELETE /api/v1/me/profiles/{id} → { id }
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function deleteProfileLogic(repo, user, input, req) {
  const { profile } = await findOwnProfile(repo, user, String(input?.id ?? ""));
  if (profile.is_primary) throw forbidden("The primary profile cannot be deleted.");

  const deletedAt = new Date().toISOString();
  await repo.updateProfile(profile.id, { deleted_at: deletedAt, pin_hash: "", pin_locked_until: null });
  await repo.createAudit(
    auditEntry(user, req, {
      action: "profile.delete",
      entity_type: "Profile",
      entity_id: profile.id,
      before: { name: profile.name, is_kids: profile.is_kids },
      after: { deleted_at: deletedAt },
    }),
  );
  return { id: profile.id };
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
    const data = await deleteProfileLogic(repo, user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});