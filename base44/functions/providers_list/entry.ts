import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { listResult } from "../../shared/list.ts";
import {
  authzFailure,
  createAuthzRepository,
  requirePermission,
} from "../../shared/authz.ts";

/**
 * providers_list — one provider per capability, simulators only.
 *
 * Contract: GET /api/v1/admin/providers → ProviderConfig[]
 * Permission: admin only (temporary check until P04).
 */

// ===== LOGIC (portable) =====
export function sortByCapability(rows) {
  return [...rows].sort((left, right) =>
    String(left.capability).localeCompare(String(right.capability)),
  );
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const providers = base44.asServiceRole.entities.ProviderConfig;
  return {
    async listAll() {
      return providers.filter({}, "capability", 100);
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
      await requirePermission(createAuthzRepository(base44), user, "providers", "view");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }

    const rows = await createRepository(base44).listAll();
    return Response.json({ ok: true, data: listResult(sortByCapability(rows)) });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not load providers." },
      },
      { status: 500 },
    );
  }
});