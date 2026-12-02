import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import {
  failureResponse,
  readBody,
  createAccountsRepository,
  auditEntry,
  notFound,
  conflict,
} from "../../shared/accounts.ts";

/**
 * admin_legal_publish — make one version the live one. Older versions stay in
 * the list, readable.
 *
 * Contract: POST /api/v1/admin/legal/{id}/publish → LegalDocument
 * Permission: settings.edit
 */

// ===== LOGIC (portable) =====
export async function publishLegal(repo, user, input, req) {
  const existing = await repo.getLegal(String(input?.id ?? ""));
  if (!existing) throw notFound("That document version no longer exists.");
  if (existing.published_at) throw conflict("That version is already published.");

  const publishedAt = new Date().toISOString();
  const updated = await repo.updateLegal(existing.id, { published_at: publishedAt });
  await repo.createAudit(
    auditEntry(user, req, {
      action: "admin.legal.publish",
      entity_type: "LegalDocument",
      entity_id: existing.id,
      before: { published_at: null, version: existing.version },
      after: { published_at: publishedAt, version: existing.version },
    }),
  );
  return updated;
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createAccountsRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    try {
      await requirePermission(createAuthzRepository(base44), user, "settings", "edit");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }
    const body = await readBody(req);
    const repo = createRepository(base44);
    const data = await publishLegal(repo, user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});