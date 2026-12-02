import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import {
  failureResponse,
  readBody,
  createAccountsRepository,
  auditEntry,
  validation,
  notFound,
  conflict,
} from "../../shared/accounts.ts";
import {
  MARKET_CODE_PATTERN,
  CURRENCY_PATTERN,
  COUNTRY_PATTERN,
  normalizeMarketCode,
  normalizeCountryCode,
  conflictingMarket,
} from "../../shared/markets.ts";

/**
 * market_upsert — create or edit a pricing region.
 *
 * Rules: the code is unique and uppercase; the currency must be one the
 * platform supports; exactly one market is the default; the default market is
 * always active and covers no countries; a country belongs to only one active
 * non-default market.
 *
 * Contract: PUT /api/v1/admin/markets → Market
 * Permission: settings.edit
 */

// ===== LOGIC (portable) =====
export function normalizeMarketInput(input) {
  const code = normalizeMarketCode(input?.code);
  if (!MARKET_CODE_PATTERN.test(code)) {
    throw validation("Use an uppercase market code such as GLOBAL, IN or NG.");
  }
  const name = String(input?.name ?? "").trim();
  if (!name) throw validation("Give the market a name.");
  if (name.length > 60) throw validation("Market names are limited to 60 characters.");
  const currency = String(input?.currency ?? "").trim().toUpperCase();
  if (!CURRENCY_PATTERN.test(currency)) throw validation("Choose a currency.");

  const countries = [
    ...new Set(
      (Array.isArray(input?.countries) ? input.countries : [])
        .map(normalizeCountryCode)
        .filter((country) => COUNTRY_PATTERN.test(country)),
    ),
  ].sort();

  return {
    code,
    name,
    currency,
    billing_entity_id: String(input?.billing_entity_id ?? ""),
    countries,
    is_default: input?.is_default === true,
    is_active: input?.is_active !== false,
    sort_order: Number.isFinite(Number(input?.sort_order)) ? Number(input.sort_order) : 0,
  };
}

function supportedCurrencies(settingRow) {
  try {
    const raw = settingRow?.value;
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    return Array.isArray(parsed) ? parsed.map((value) => String(value).toUpperCase()) : [];
  } catch {
    return [];
  }
}

export async function upsertMarket(repo, user, input, req) {
  const fields = normalizeMarketInput(input);
  const enabled = supportedCurrencies(await repo.getSetting("app.supported_currencies"));
  if (enabled.length && !enabled.includes(fields.currency)) {
    throw validation("That currency is not enabled for this platform.");
  }

  const rows = await repo.listMarkets();
  const id = String(input?.id ?? "");
  const existing = id ? await repo.getMarket(id) : await repo.findMarketByCode(fields.code);
  if (id && !existing) throw notFound("That market no longer exists.");

  const clash = rows.find((row) => row.code === fields.code && row.id !== existing?.id);
  if (clash) throw conflict("Another market already uses that code.");

  const isDefault = existing?.is_default === true || fields.is_default;
  const isActive = isDefault ? true : fields.is_active;
  const countries = isDefault ? [] : fields.countries;

  if (isActive && countries.length) {
    const other = conflictingMarket(countries, rows, existing?.id ?? null);
    if (other) throw conflict(`${other.code} already covers one of those countries.`);
  }

  if (isDefault) {
    const others = rows.filter((row) => row.is_default === true && row.id !== existing?.id);
    await Promise.all(
      others.map((row) => repo.updateMarket(row.id, { is_default: false, countries: row.countries ?? [] })),
    );
  }

  const payload = { ...fields, countries, is_default: isDefault, is_active: isActive };
  const saved = existing
    ? await repo.updateMarket(existing.id, payload)
    : await repo.createMarket(payload);

  await repo.createAudit(
    auditEntry(user, req, {
      action: existing ? "admin.market.update" : "admin.market.create",
      entity_type: "Market",
      entity_id: saved.id,
      before: existing
        ? {
            code: existing.code,
            name: existing.name,
            currency: existing.currency,
            countries: existing.countries ?? [],
            is_default: existing.is_default === true,
            is_active: existing.is_active !== false,
          }
        : null,
      after: {
        code: payload.code,
        name: payload.name,
        currency: payload.currency,
        countries: payload.countries,
        is_default: payload.is_default,
        is_active: payload.is_active,
      },
    }),
  );

  return saved;
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createAccountsRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    try {
      await requirePermission(createAuthzRepository(base44), user, "settings", "edit");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }
    const body = await readBody(req);
    const repo = createRepository(base44);
    const data = await upsertMarket(repo, user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});