import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { listResult } from "../../shared/list.ts";
import {
  authzFailure,
  createAuthzRepository,
  requirePermission,
} from "../../shared/authz.ts";

/**
 * integration_listEvents — the inbound event log, newest first.
 *
 * Contract: GET /api/v1/admin/integration-events → IntegrationEvent[] (50)
 * Permission: admin only (temporary check until P04).
 */

// ===== LOGIC (portable) =====
export const PAGE_SIZE = 50;

export function buildEventQuery(filters) {
  const query = {};
  const provider = String(filters?.provider ?? "").trim();
  const capability = String(filters?.capability ?? "").trim();
  const status = String(filters?.processing_status ?? "").trim();
  if (provider) query.provider = provider;
  if (capability) query.capability = capability;
  if (status) query.processing_status = status;

  const range = {};
  if (filters?.from) range.$gte = String(filters.from);
  if (filters?.to) range.$lte = String(filters.to);
  if (Object.keys(range).length > 0) query.created_date = range;

  return query;
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const events = base44.asServiceRole.entities.IntegrationEvent;
  return {
    async list(query) {
      return events.filter(query, "-created_date", PAGE_SIZE);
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
      await requirePermission(createAuthzRepository(base44), user, "integration_events", "view");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }

    const url = new URL(req.url);
    const body = await req.json().catch(() => ({}));
    const filters = {
      provider: body?.provider ?? url.searchParams.get("provider"),
      capability: body?.capability ?? url.searchParams.get("capability"),
      processing_status: body?.processing_status ?? url.searchParams.get("processing_status"),
      from: body?.from ?? url.searchParams.get("from"),
      to: body?.to ?? url.searchParams.get("to"),
    };

    const rows = await createRepository(base44).list(buildEventQuery(filters));
    return Response.json({ ok: true, data: listResult(rows, 1, PAGE_SIZE) });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not load integration events." },
      },
      { status: 500 },
    );
  }
});