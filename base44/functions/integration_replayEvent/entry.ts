import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { runHandler } from "../../shared/integration.ts";
import {
  authzFailure,
  createAuthzRepository,
  requirePermission,
} from "../../shared/authz.ts";

/**
 * integration_replayEvent — run a stored event through the handler registry
 * again, and audit who did it.
 *
 * Contract: POST /api/v1/admin/integration-events/{id}/replay → IntegrationEvent
 * Permission: admin only (temporary check until P04).
 */

// ===== LOGIC (portable) =====
export async function replayEvent(repo, id, nowIso) {
  const before = await repo.get(id);
  if (!before) return null;
  const reset = await repo.update(id, {
    processing_status: "received",
    error_message: "",
    processed_at: null,
  });
  const after = await runHandler(repo, reset, nowIso);
  return { before, after };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const events = base44.asServiceRole.entities.IntegrationEvent;
  const auditLog = base44.asServiceRole.entities.AuditLog;
  return {
    async get(id) {
      return events.get(id).catch(() => null);
    },
    async update(id, data) {
      return events.update(id, data);
    },
    async createAudit(entry) {
      return auditLog.create(entry);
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
      await requirePermission(createAuthzRepository(base44), user, "integration_events", "edit");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }

    const url = new URL(req.url);
    const body = await req.json().catch(() => ({}));
    const id = String(body?.id ?? url.searchParams.get("id") ?? "");
    if (!id) {
      return Response.json(
        { ok: false, error: { code: "validation", message: "An event id is required." } },
        { status: 400 },
      );
    }

    const repo = createRepository(base44);
    const result = await replayEvent(repo, id, new Date().toISOString());
    if (!result) {
      return Response.json(
        { ok: false, error: { code: "not_found", message: "That event no longer exists." } },
        { status: 404 },
      );
    }

    await repo.createAudit({
      actor_user_id: user.id,
      actor_role: user.role,
      action: "integration_event.replay",
      entity_type: "IntegrationEvent",
      entity_id: id,
      before: result.before,
      after: result.after,
      ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim(),
      occurred_at: new Date().toISOString(),
    });

    return Response.json({ ok: true, data: result.after });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not replay the event." },
      },
      { status: 500 },
    );
  }
});