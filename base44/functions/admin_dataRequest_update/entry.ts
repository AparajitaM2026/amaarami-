import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import {
  failureResponse,
  readBody,
  createAccountsRepository,
  auditEntry,
  validation,
  notFound,
  DATA_REQUEST_STATUS,
} from "../../shared/accounts.ts";

/**
 * admin_dataRequest_update — move a privacy request through its lifecycle.
 *
 * Contract: PATCH /api/v1/admin/data-requests/{id} → DataRequest
 * Permission: data_requests.edit
 */

// ===== LOGIC (portable) =====
export async function updateDataRequest(repo, user, input, req) {
  const id = String(input?.id ?? "");
  const status = String(input?.status ?? "");
  if (!DATA_REQUEST_STATUS.includes(status)) throw validation("Choose a valid status.");

  const existing = await repo.getDataRequest(id);
  if (!existing) throw notFound("That request no longer exists.");

  const handledBy = String(input?.handled_by ?? user.email ?? "").slice(0, 120);
  const patch = { status, handled_by: handledBy, completed_at: status === "completed" ? new Date().toISOString() : null };
  if (status !== "completed") delete patch.completed_at;

  const updated = await repo.updateDataRequest(id, patch);
  await repo.createAudit(
    auditEntry(user, req, {
      action: "data_request.update",
      entity_type: "DataRequest",
      entity_id: id,
      before: { status: existing.status, handled_by: existing.handled_by ?? null },
      after: { status, handled_by: handledBy, note: String(input?.note ?? "").slice(0, 1000) },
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
      await requirePermission(createAuthzRepository(base44), user, "data_requests", "edit");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }
    const body = await readBody(req);
    const repo = createRepository(base44);
    const data = await updateDataRequest(repo, user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});