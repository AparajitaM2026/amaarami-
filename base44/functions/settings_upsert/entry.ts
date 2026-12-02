import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authzFailure,
  createAuthzRepository,
  requirePermission,
} from "../../shared/authz.ts";

/**
 * settings_upsert — create or update one system setting, and audit the change.
 *
 * Contract: PUT /api/v1/admin/settings/{key} → SystemSetting
 * Permission: admin only (temporary check until P04).
 */

// ===== LOGIC (portable) =====
class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.code = "validation";
  }
}

const KEY_PATTERN = /^[a-z0-9_]+(\.[a-z0-9_]+)*$/;
const VALUE_TYPES = ["string", "number", "boolean", "json"];

export function assertParses(value, valueType) {
  if (valueType === "number" && !Number.isFinite(Number(value))) {
    throw new ValidationError("The value must be a number.");
  }
  if (valueType === "boolean" && value !== "true" && value !== "false") {
    throw new ValidationError("The value must be true or false.");
  }
  if (valueType === "json") {
    try {
      JSON.parse(value);
    } catch {
      throw new ValidationError("The value must be valid JSON.");
    }
  }
}

export function normalizeSettingInput(input) {
  const key = String(input?.key ?? "").trim();
  const valueType = String(input?.value_type ?? "string");
  const value = typeof input?.value === "string" ? input.value : String(input?.value ?? "");

  if (!key) throw new ValidationError("A key is required.");
  if (key.length > 100) throw new ValidationError("Keys are limited to 100 characters.");
  if (!KEY_PATTERN.test(key)) {
    throw new ValidationError("Use lowercase letters, digits, dots and underscores only.");
  }
  if (!VALUE_TYPES.includes(valueType)) throw new ValidationError("Unknown value type.");
  if (value.length > 2000) throw new ValidationError("Values are limited to 2000 characters.");
  assertParses(value, valueType);

  return {
    key,
    value,
    value_type: valueType,
    description: String(input?.description ?? "").slice(0, 300),
    is_public: input?.is_public === true,
  };
}

export async function upsertSetting(repo, input, actorId) {
  const normalized = normalizeSettingInput(input);
  const existing = await repo.findByKey(normalized.key);
  const payload = { ...normalized, updated_by: actorId };
  const after = existing ? await repo.update(existing.id, payload) : await repo.create(payload);
  return { before: existing ?? null, after };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const settings = base44.asServiceRole.entities.SystemSetting;
  const auditLog = base44.asServiceRole.entities.AuditLog;
  return {
    async findByKey(key) {
      const rows = await settings.filter({ key }, "-created_date", 1);
      return rows[0] ?? null;
    },
    async create(data) {
      return settings.create(data);
    },
    async update(id, data) {
      return settings.update(id, data);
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
      await requirePermission(createAuthzRepository(base44), user, "settings", "edit");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }

    const body = await req.json().catch(() => ({}));
    const repo = createRepository(base44);
    const { before, after } = await upsertSetting(repo, body, user.id);

    await repo.createAudit({
      actor_user_id: user.id,
      actor_role: user.role,
      action: before ? "setting.update" : "setting.create",
      entity_type: "SystemSetting",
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
        error: { code: "server", message: error?.message ?? "Could not save the setting." },
      },
      { status: 500 },
    );
  }
});