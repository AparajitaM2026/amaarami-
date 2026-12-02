import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { canonicalPayload, hmacHex, receiveEvent } from "../../shared/integration.ts";
import {
  authzFailure,
  createAuthzRepository,
  getEnvironment,
  requirePermission,
} from "../../shared/authz.ts";

/**
 * simulator_emitTestEvent — development-only "send a webhook to ourselves".
 * Builds a test.ping event, signs it here, and runs the same pipeline as
 * integration_receiveEvent (a direct logic call, never an HTTP hop).
 *
 * Contract: POST /api/v1/dev/simulator/test-event → IntegrationEvent
 * Permission: admin only, and refused when app.environment is production.
 */

// ===== LOGIC (portable) =====
export function buildTestEvent(nowIso) {
  return {
    provider: "simulator",
    capability: "analytics_events",
    event_type: "test.ping",
    external_id: `test_ping_${crypto.randomUUID()}`,
    payload: { emitted_at: nowIso, note: "Simulated test event." },
  };
}

export async function emitTestEvent(repo, secret, nowIso) {
  const event = buildTestEvent(nowIso);
  const signature = await hmacHex(secret, canonicalPayload(event));
  return receiveEvent(repo, { ...event, signature }, { secret, nowIso });
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const events = base44.asServiceRole.entities.IntegrationEvent;
  return {
    async create(data) {
      return events.create(data);
    },
    async update(id, data) {
      return events.update(id, data);
    },
    async findByExternalId(provider, externalId) {
      const rows = await events.filter({ provider, external_id: externalId }, "-created_date", 1);
      return rows[0] ?? null;
    },
    getEnvironment: () => getEnvironment(base44),
  };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // AUTHZ v1
    const user = await base44.auth.me().catch(() => null);
    try {
      await requirePermission(createAuthzRepository(base44), user, "integration_events", "create");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }

    const repo = createRepository(base44);
    const environment = await repo.getEnvironment();
    if (environment === "production") {
      return Response.json(
        {
          ok: false,
          error: { code: "forbidden", message: "Test events are disabled in production." },
        },
        { status: 403 },
      );
    }

    const result = await emitTestEvent(
      repo,
      Deno.env.get("SIMULATOR_SIGNING_SECRET") ?? "",
      new Date().toISOString(),
    );

    return Response.json({
      ok: true,
      data: { id: result.record.id, processing_status: result.record.processing_status },
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not emit the test event." },
      },
      { status: 500 },
    );
  }
});