import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { listResult } from "../../shared/list.ts";
import {
  authzFailure,
  createAuthzRepository,
  requirePermission,
} from "../../shared/authz.ts";

/**
 * audit_list — the append-only audit trail, newest first.
 *
 * Contract: GET /api/v1/admin/audit-log → AuditLog[] (50 per page)
 * Permission: admin only (temporary check until P04). Read-only by design:
 * there is no update or delete function for AuditLog anywhere.
 */

// ===== LOGIC (portable) =====
export const PAGE_SIZE = 50;

export function buildAuditQuery(filters) {
  const query = {};
  const actor = String(filters?.actor_user_id ?? "").trim();
  const entityType = String(filters?.entity_type ?? "").trim();
  const action = String(filters?.action ?? "").trim();
  if (actor) query.actor_user_id = actor;
  if (entityType) query.entity_type = entityType;
  if (action) query.action = action;

  const range = {};
  if (filters?.from) range.$gte = String(filters.from);
  if (filters?.to) range.$lte = String(filters.to);
  if (Object.keys(range).length > 0) query.occurred_at = range;

  return query;
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const auditLog = base44.asServiceRole.entities.AuditLog;
  return {
    async list(query) {
      return auditLog.filter(query, "-occurred_at", PAGE_SIZE);
    },
  };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // AUTHZ v1
    const user = await base44.auth.me().catch(() => null);
    try {
      await requirePermission(createAuthzRepository(base44), user, "audit_log", "view");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }

    const url = new URL(req.url);
    const body = await req.json().catch(() => ({}));
    const filters = {
      actor_user_id: body?.actor_user_id ?? url.searchParams.get("actor_user_id"),
      entity_type: body?.entity_type ?? url.searchParams.get("entity_type"),
      action: body?.action ?? url.searchParams.get("action"),
      from: body?.from ?? url.searchParams.get("from"),
      to: body?.to ?? url.searchParams.get("to"),
    };

    const rows = await createRepository(base44).list(buildAuditQuery(filters));
    return Response.json({ ok: true, data: listResult(rows, 1, PAGE_SIZE) });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not load the audit log." },
      },
      { status: 500 },
    );
  }
});