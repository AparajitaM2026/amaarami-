import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";

/**
 * system_health — the reference backend function.
 *
 * Three sections, always in this order:
 *   LOGIC      pure functions, no Base44 knowledge, receive a repository object
 *   REPOSITORY the only place that touches base44.asServiceRole.entities
 *   HANDLER    authenticates, validates, calls the logic, returns the envelope
 *
 * Contract: GET /api/v1/system/health → { status, server_time, environment }
 * Permission: public.
 */

// ===== LOGIC (portable) =====
export async function getHealth(repo, nowIso) {
  const environment = (await repo.getSetting("app.environment")) ?? "development";
  return { status: "ok", server_time: nowIso, environment };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const settings = base44.asServiceRole.entities.SystemSetting;
  return {
    async getSetting(key) {
      const rows = await settings.filter({ key }, "-created_date", 1);
      return rows[0]?.value ?? null;
    },
  };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const data = await getHealth(createRepository(base44), new Date().toISOString());
    return Response.json({ ok: true, data });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "The health check failed." },
      },
      { status: 500 },
    );
  }
});