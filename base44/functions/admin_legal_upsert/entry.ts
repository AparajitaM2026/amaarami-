import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import {
  failureResponse,
  readBody,
  createAccountsRepository,
  auditEntry,
  nextDraftVersion,
  validation,
  notFound,
  LEGAL_DOC_TYPES,
} from "../../shared/accounts.ts";

/**
 * admin_legal_upsert — save a legal document's body.
 * Editing an already published document writes a new draft row, so the
 * published version stays readable in the list.
 *
 * Contract: PUT /api/v1/admin/legal → LegalDocument
 * Permission: settings.edit
 */

// ===== LOGIC (portable) =====
export function normalizeLegalInput(input, marketCodes = []) {
  const docType = String(input?.doc_type ?? "");
  if (!LEGAL_DOC_TYPES.includes(docType)) throw validation("Choose a document type.");
  const market = String(input?.market ?? "").trim().toUpperCase();
  if (!market) throw validation("Choose a market.");
  if (marketCodes.length && !marketCodes.includes(market)) throw validation("Choose a market.");
  const languageCode = String(input?.language_code ?? "en").trim().slice(0, 8) || "en";
  const body = String(input?.body ?? "");
  if (!body.trim()) throw validation("The document body cannot be empty.");
  return { doc_type: docType, market, language_code: languageCode, body };
}

export async function upsertLegal(repo, user, input, req) {
  const marketRows = await repo.listMarkets();
  const fields = normalizeLegalInput(input, marketRows.map((row) => row.code));
  const id = String(input?.id ?? "");
  const version = String(input?.version ?? "").trim();

  if (id) {
    const existing = await repo.getLegal(id);
    if (!existing) throw notFound("That document version no longer exists.");
    if (existing.published_at) {
      const siblings = await repo.listLegal({ doc_type: existing.doc_type, market: existing.market });
      const draft = await repo.createLegal({
        ...fields,
        version: version || nextDraftVersion(siblings),
        published_at: null,
      });
      await repo.createAudit(
        auditEntry(user, req, {
          action: "admin.legal.revise",
          entity_type: "LegalDocument",
          entity_id: draft.id,
          before: { id: existing.id, version: existing.version },
          after: { version: draft.version, doc_type: draft.doc_type, market: draft.market },
        }),
      );
      return draft;
    }
    const patch = { ...fields };
    if (version) patch.version = version;
    const updated = await repo.updateLegal(existing.id, patch);
    await repo.createAudit(
      auditEntry(user, req, {
        action: "admin.legal.update",
        entity_type: "LegalDocument",
        entity_id: existing.id,
        before: { version: existing.version, length: String(existing.body ?? "").length },
        after: { version: updated.version, length: fields.body.length },
      }),
    );
    return updated;
  }

  const siblings = await repo.listLegal({ doc_type: fields.doc_type, market: fields.market });
  const created = await repo.createLegal({
    ...fields,
    version: version || nextDraftVersion(siblings),
    published_at: null,
  });
  await repo.createAudit(
    auditEntry(user, req, {
      action: "admin.legal.create",
      entity_type: "LegalDocument",
      entity_id: created.id,
      before: null,
      after: { version: created.version, doc_type: created.doc_type, market: created.market },
    }),
  );
  return created;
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
    const data = await upsertLegal(repo, user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});