import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";

/**
 * settings_getPublic — the settings a signed-out page may read.
 *
 * Contract: GET /api/v1/settings/public → { key: parsed value }
 * Permission: public.
 */

// ===== LOGIC (portable) =====
export function parseSettingValue(value, valueType) {
  if (valueType === "number") {
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }
  if (valueType === "boolean") return value === "true";
  if (valueType === "json") {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }
  return value;
}

export function toPublicMap(rows) {
  return rows.reduce((map, row) => {
    if (row.is_public) map[row.key] = parseSettingValue(row.value, row.value_type);
    return map;
  }, {});
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const settings = base44.asServiceRole.entities.SystemSetting;
  return {
    async listPublic() {
      return settings.filter({ is_public: true }, "key", 500);
    },
  };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const rows = await createRepository(base44).listPublic();
    return Response.json({ ok: true, data: toPublicMap(rows) });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not load public settings." },
      },
      { status: 500 },
    );
  }
});