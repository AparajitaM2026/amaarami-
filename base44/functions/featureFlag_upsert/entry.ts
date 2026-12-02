import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authzFailure,
  createAuthzRepository,
  requirePermission,
} from "../../shared/authz.ts";

/**
 * featureFlag_upsert — create or update one flag, and audit the change.
 *
 * Contract: PUT /api/v1/admin/feature-flags/{key} → FeatureFlag
 * Permission: admin only (temporary check until P04).
 */

// ===== LOGIC (portable) =====
class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.code = "validation";
  }
}

const KEY_PATTERN = /^[a-z][a-z0-9_]*$/;
const MARKET_CODE_PATTERN = /^[A-Z][A-Z0-9]{1,11}$/;

export function normalizeFlagInput(input) {
  const key = String(input?.key ?? "").trim();
  if (!key) throw new ValidationError("A key is required.");
  if (!KEY_PATTERN.test(key)) {
    throw new ValidationError("Use lowercase snake_case, for example written_reviews.");
  }
  // Market codes; an empty list means every market.
  const markets = Array.isArray(input?.markets)
    ? [...new Set(input.markets.map((market) => String(market ?? "").trim().toUpperCase()))].filter(
        (market) => MARKET_CODE_PATTERN.test(market),
      )
    : [];
  return {
    key,
    description: String(input?.description ?? "").slice(0, 300),
    is_enabled: input?.is_enabled === true,
    markets,
  };
}

export async function upsertFlag(repo, input) {
  const normalized = normalizeFlagInput(input);
  const existing = await repo.findByKey(normalized.key);
  const after = existing
    ? await repo.update(existing.id, normalized)
    : await repo.create(normalized);
  return { before: existing ?? null, after };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const flags = base44.asServiceRole.entities.FeatureFlag;
  const auditLog = base44.asServiceRole.entities.AuditLog;
  return {
    async findByKey(key) {
      const rows = await flags.filter({ key }, "-created_date", 1);
      return rows[0] ?? null;
    },
    async create(data) {
      return flags.create(data);
    },
    async update(id, data) {
      return flags.update(id, data);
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
      await requirePermission(createAuthzRepository(base44), user, "feature_flags", "edit");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }

    const body = await req.json().catch(() => ({}));
    const repo = createRepository(base44);
    const { before, after } = await upsertFlag(repo, body);

    await repo.createAudit({
      actor_user_id: user.id,
      actor_role: user.role,
      action: before ? "feature_flag.update" : "feature_flag.create",
      entity_type: "FeatureFlag",
      entity_id: after.id,
      before,
      after,
      ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim(),
      occurred_at: new Date().toISOString(),
    });

    return Response.json({ ok: true, data: after });
  } catch (error) {
    if (error?.code === "validation") {
      return Response.json(
        { ok: false, error: { code: "validation", message: error.message } },
        { status: 400 },
      );
    }
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not save the feature flag." },
      },
      { status: 500 },
    );
  }
});