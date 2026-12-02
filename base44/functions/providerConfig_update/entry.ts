import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authzFailure,
  createAuthzRepository,
  requirePermission,
} from "../../shared/authz.ts";

/**
 * providerConfig_update — flip a provider on/off or edit its public settings.
 * The mode is locked to "simulated"; anything else is refused.
 *
 * Contract: PATCH /api/v1/admin/providers → ProviderConfig
 * Permission: admin only (temporary check until P04).
 */

// ===== LOGIC (portable) =====
class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.code = "validation";
  }
}

export const LOCKED_MODE_MESSAGE =
  "Base44 runs simulators only; live providers connect on our own backend.";

export function normalizeProviderInput(input) {
  const capability = String(input?.capability ?? "");
  if (!capability) throw new ValidationError("A capability is required.");
  if (input?.mode !== undefined && input.mode !== "simulated") {
    throw new ValidationError(LOCKED_MODE_MESSAGE);
  }
  const settings = input?.public_settings ?? {};
  const isObject = settings !== null && typeof settings === "object" && !Array.isArray(settings);
  if (!isObject) throw new ValidationError("Public settings must be a JSON object.");

  return {
    capability,
    is_enabled: input?.is_enabled !== false,
    public_settings: settings,
  };
}

export async function updateProvider(repo, input) {
  const normalized = normalizeProviderInput(input);
  const existing = await repo.findByCapability(normalized.capability);
  if (!existing) throw new ValidationError("That capability has no provider configured.");
  const after = await repo.update(existing.id, {
    is_enabled: normalized.is_enabled,
    public_settings: normalized.public_settings,
    mode: existing.mode ?? "simulated",
  });
  return { before: existing, after };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const providers = base44.asServiceRole.entities.ProviderConfig;
  const auditLog = base44.asServiceRole.entities.AuditLog;
  return {
    async findByCapability(capability) {
      const rows = await providers.filter({ capability }, "-created_date", 1);
      return rows[0] ?? null;
    },
    async update(id, data) {
      return providers.update(id, data);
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
      await requirePermission(createAuthzRepository(base44), user, "providers", "edit");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }

    const body = await req.json().catch(() => ({}));
    const repo = createRepository(base44);
    const { before, after } = await updateProvider(repo, body);

    await repo.createAudit({
      actor_user_id: user.id,
      actor_role: user.role,
      action: "provider_config.update",
      entity_type: "ProviderConfig",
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
        error: { code: "server", message: error?.message ?? "Could not update the provider." },
      },
      { status: 500 },
    );
  }
});