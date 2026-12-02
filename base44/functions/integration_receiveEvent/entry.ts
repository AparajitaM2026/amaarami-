import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { receiveEvent } from "../../shared/integration.ts";

/**
 * integration_receiveEvent — signed webhook intake for the simulators.
 *
 * Contract: POST /api/v1/webhooks/{provider}
 * Permission: none (the HMAC signature is the credential).
 *
 * A bad signature still stores the event (flagged invalid, failed) and answers
 * 401. A repeat of provider + external_id answers 200 as ignored_duplicate and
 * is not processed again.
 */

// ===== LOGIC (portable) =====
// The pipeline lives in base44/shared/integration.ts so simulator_emitTestEvent
// runs the identical code without an HTTP hop.
export async function receiveIntegrationEvent(repo, input, secret, nowIso) {
  return receiveEvent(repo, input, { secret, nowIso });
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const events = base44.asServiceRole.entities.IntegrationEvent;
  const auditLog = base44.asServiceRole.entities.AuditLog;
  return {
    async create(data) {
      return events.create(data);
    },
    async update(id, data) {
      return events.update(id, data);
    },
    async createAudit(entry) {
      return auditLog.create(entry);
    },
    async findByExternalId(provider, externalId) {
      const rows = await events.filter(
        { provider, external_id: externalId },
        "-created_date",
        1,
      );
      return rows[0] ?? null;
    },
  };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const secret = Deno.env.get("SIMULATOR_SIGNING_SECRET") ?? "";
    const repo = createRepository(base44);

    const result = await receiveIntegrationEvent(repo, body, secret, new Date().toISOString());

    await repo.createAudit({
      actor_user_id: `provider:${result.record.provider}`,
      actor_role: "provider",
      action: result.duplicate ? "integration_event.duplicate" : "integration_event.receive",
      entity_type: "IntegrationEvent",
      entity_id: result.record.id,
      before: null,
      after: result.record,
      ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim(),
      occurred_at: new Date().toISOString(),
    });

    if (result.status === 401) {
      return Response.json(
        { ok: false, error: { code: "forbidden", message: "Invalid signature." } },
        { status: 401 },
      );
    }

    return Response.json({
      ok: true,
      data: {
        id: result.record.id,
        processing_status: result.duplicate
          ? "ignored_duplicate"
          : result.record.processing_status,
        duplicate: result.duplicate,
      },
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not receive the event." },
      },
      { status: 500 },
    );
  }
});