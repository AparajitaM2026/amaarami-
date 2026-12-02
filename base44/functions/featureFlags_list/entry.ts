import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { listResult } from "../../shared/list.ts";
import {
  authzFailure,
  createAuthzRepository,
  requirePermission,
} from "../../shared/authz.ts";

/**
 * featureFlags_list — every flag, for the admin table.
 *
 * Contract: GET /api/v1/admin/feature-flags → FeatureFlag[]
 * Permission: admin only (temporary check until P04).
 */

// ===== LOGIC (portable) =====
export function sortByKey(rows) {
  return [...rows].sort((left, right) => String(left.key).localeCompare(String(right.key)));
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const flags = base44.asServiceRole.entities.FeatureFlag;
  return {
    async listAll() {
      return flags.filter({}, "key", 500);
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
      await requirePermission(createAuthzRepository(base44), user, "feature_flags", "view");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }

    const rows = await createRepository(base44).listAll();
    return Response.json({ ok: true, data: listResult(sortByKey(rows)) });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not load feature flags." },
      },
      { status: 500 },
    );
  }
});