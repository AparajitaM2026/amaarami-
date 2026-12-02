import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, createAccountsRepository } from "../../shared/accounts.ts";
import {
  normalizeCountryCode,
  resolveMarketForCountry,
  defaultMarketOf,
} from "../../shared/markets.ts";

/**
 * market_resolveForCountry — the pricing region a country is served in.
 * Public: bootstrap and pricing need it before the visitor signs in.
 *
 * Contract: GET /api/v1/markets/resolve?country=NG → { country, market }
 * Permission: public
 */

// ===== LOGIC (portable) =====
export function marketView(market) {
  if (!market) return null;
  return {
    code: market.code,
    name: market.name,
    currency: market.currency,
    countries: Array.isArray(market.countries) ? market.countries : [],
    is_default: market.is_default === true,
  };
}

export async function resolveForCountry(repo, country) {
  const rows = await repo.listMarkets();
  const code = normalizeCountryCode(country);
  const market = resolveMarketForCountry(code, rows) ?? defaultMarketOf(rows);
  return { country: code, market: marketView(market) };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createAccountsRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const url = new URL(req.url);
    let country = url.searchParams.get("country") ?? "";
    if (req.method !== "GET") {
      const body = await req.json().catch(() => ({}));
      country = body?.country ?? country;
    }
    const repo = createRepository(base44);
    const data = await resolveForCountry(repo, country);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});