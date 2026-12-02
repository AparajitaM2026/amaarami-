import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";

/**
 * featureFlags_getForMarket — the flags switched on for one market.
 *
 * Contract: GET /api/v1/feature-flags?market=IN → string[] (flag keys)
 * Permission: public.
 */

// ===== LOGIC (portable) =====
export function enabledKeysForMarket(rows, market) {
  return rows
    .filter((row) => {
      if (!row.is_enabled) return false;
      const markets = Array.isArray(row.markets) ? row.markets : [];
      return markets.length === 0 || !market || markets.includes(market);
    })
    .map((row) => row.key);
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const flags = base44.asServiceRole.entities.FeatureFlag;
  return {
    async listEnabled() {
      return flags.filter({ is_enabled: true }, "key", 500);
    },
  };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const url = new URL(req.url);
    const body = await req.json().catch(() => ({}));
    const market = String(body?.market ?? url.searchParams.get("market") ?? "").toUpperCase();
    const rows = await createRepository(base44).listEnabled();
    return Response.json({ ok: true, data: enabledKeysForMarket(rows, market) });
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