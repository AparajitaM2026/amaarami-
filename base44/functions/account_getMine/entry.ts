import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  failureResponse,
  createAccountsRepository,
  readNumberSetting,
  notFound,
} from "../../shared/accounts.ts";
import { marketByCode, resolveMarketForCountry } from "../../shared/markets.ts";

/**
 * account_getMine — the caller's account, market, billing company and counts.
 *
 * Contract: GET /api/v1/me/account
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function getMyAccount(repo, user) {
  const account = user.account_id ? await repo.getAccount(user.account_id) : await repo.findAccountByOwner(user.id);
  if (!account) throw notFound("This account has not been set up yet.");
  const billing = await repo.getBilling(account.billing_entity_id);
  const marketRows = await repo.listMarkets();
  const market = account.market_code
    ? marketByCode(account.market_code, marketRows)
    : resolveMarketForCountry(account.country, marketRows);

  const [profileRows, deviceRows, maxProfiles, maxDevices] = await Promise.all([
    repo.listProfiles(account.id),
    repo.listDevices(account.id),
    readNumberSetting(repo, "profiles.max_per_account"),
    readNumberSetting(repo, "devices.max_per_account"),
  ]);

  // Only active devices count against the limit; revoked ones stay on record.
  const activeDevices = deviceRows.filter((row) => row.status === "active");

  return {
    account,
    billing_entity_name: billing?.legal_name ?? null,
    billing_tax_id: billing?.tax_id ?? null,
    invoice_prefix: billing?.invoice_prefix ?? null,
    country: account.country ?? "",
    market: market?.code ?? account.market_code ?? null,
    market_code: market?.code ?? account.market_code ?? null,
    market_name: market?.name ?? null,
    currency: account.currency ?? market?.currency ?? null,
    member_since: account.created_date ?? null,
    profile_count: profileRows.length,
    max_profiles: maxProfiles,
    device_count: activeDevices.length,
    max_devices: maxDevices,
  };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createAccountsRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await authenticate(base44);
    const repo = createRepository(base44);
    const data = await getMyAccount(repo, user);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});