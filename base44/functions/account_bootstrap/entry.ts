import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  failureResponse,
  readBody,
  readNumberSetting,
  readSettingValue,
  createAccountsRepository,
  profileView,
  validation,
  auditEntry,
} from "../../shared/accounts.ts";
import {
  normalizeCountryCode,
  resolveMarketForCountry,
  defaultMarketOf,
  marketByCode,
  countryForMarketCode,
} from "../../shared/markets.ts";

/**
 * account_bootstrap — idempotent, called once after every sign-in.
 *
 * The country comes from the GeoProvider (simulated in Base44) and is turned
 * into a market by the country → market rule: the first active non-default
 * market listing the country, otherwise the default market. The market decides
 * the currency and the billing company. Customers never choose either.
 *
 * Contract: POST /api/v1/me/bootstrap → { account, profiles }
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====

function primaryProfileName(user) {
  const full = String(user?.full_name ?? "").trim();
  const first = full.split(" ")[0];
  if (first) return first.slice(0, 30);
  const local = String(user?.email ?? "").split("@")[0].replace(/[._-]+/g, " ").trim();
  const candidate = local ? local.split(" ")[0] : "Me";
  return candidate.charAt(0).toUpperCase() + candidate.slice(1, 30);
}

/** The billing company a market invoices through. */
async function billingForMarket(repo, market) {
  const direct = market?.billing_entity_id ? await repo.getBilling(market.billing_entity_id) : null;
  if (direct) return direct;
  const rows = await repo.listBilling();
  if (rows.length) return rows[0];
  return repo.createBilling({
    legal_name: "OTT Arabia FZ-LLC",
    country: "",
    currency: market?.currency ?? "USD",
    invoice_prefix: "OTA",
    next_invoice_no: 1,
    tax_id: "To be completed",
    address: "To be completed",
  });
}

export async function bootstrapAccount(repo, user, input, req) {
  const now = new Date().toISOString();
  const policyVersion = await readSettingValue(repo, "legal.policy_version", "2026-11");
  const consents = input?.consents ?? {};
  const marketRows = await repo.listMarkets();

  let account = user.account_id ? await repo.getAccount(user.account_id) : null;
  // A merged duplicate points at the account of record: always follow it.
  if (account && (account.status ?? "active") === "merged") {
    account = account.merged_into ? await repo.getAccount(account.merged_into) : null;
  }
  // One user, one account: reuse the existing row instead of creating a second.
  if (!account) account = await repo.findAccountByOwner(user.id);

  if (!account) {
    const market = resolveMarketForCountry(
      normalizeCountryCode(input?.dev_country),
      marketRows,
    ) ?? defaultMarketOf(marketRows);
    if (!market) throw validation("No markets are configured yet.");
    // The GeoProvider simulator's country, and a market's own country when the
    // provider had nothing to report: an account always knows where it is.
    const country =
      normalizeCountryCode(input?.dev_country) || countryForMarketCode(market.code, marketRows);
    const billing = await billingForMarket(repo, market);

    account = await repo.createAccount({
      owner_user_id: user.id,
      billing_entity_id: billing.id,
      country,
      market_code: market.code,
      currency: market.currency,
      status: "active",
    });

    const userPatch = {
      account_id: account.id,
      country,
      market_code: market.code,
      last_login_at: now,
    };
    // Staff keep their staff type; everyone else becomes a subscriber.
    if (user.user_type !== "staff") userPatch.user_type = "subscriber";
    await repo.updateUser(user.id, userPatch);

    const avatarRows = await repo.listAvatars();
    const adultAvatar = avatarRows.find((row) => row.is_active !== false && !row.is_kids_safe) ?? avatarRows[0];
    const ratingRows = await repo.listRatings();
    const adultRating = [...ratingRows].sort((left, right) => (right.min_age ?? 0) - (left.min_age ?? 0))[0];

    await repo.createProfile({
      account_id: account.id,
      name: primaryProfileName(user),
      avatar_id: adultAvatar?.id ?? "",
      is_kids: false,
      maturity_rating_id: adultRating?.id ?? "",
      ui_language: "en",
      autoplay_next: true,
      autoplay_previews: true,
      is_primary: true,
    });

    const consentRows = [
      { consent_type: "terms", is_granted: true },
      { consent_type: "privacy", is_granted: true },
      { consent_type: "marketing_email", is_granted: Boolean(consents?.marketing_email) },
      { consent_type: "marketing_sms", is_granted: Boolean(consents?.marketing_sms) },
    ];
    for (const row of consentRows) {
      await repo.createConsent({ user_id: user.id, policy_version: policyVersion, recorded_at: now, ...row });
    }

    await repo.createAudit(
      auditEntry(user, req, {
        action: "account.create",
        entity_type: "Account",
        entity_id: account.id,
        after: { country, market_code: market.code, currency: market.currency },
      }),
    );
  } else {
    // Complete an account created before markets existed. A pre-G1 row carries
    // only a country (IN / AE) or a legacy `market` word and no market_code:
    // it is filled in from that value, otherwise from the country → market
    // rule. Nothing here may fail — the sign-in must always finish.
    const legacyMarket =
      account.market_code || account.market || account.region || account.market_value || "";
    let market = marketByCode(legacyMarket, marketRows);

    // The GeoProvider simulator's country, else what the row already says.
    let country = normalizeCountryCode(input?.dev_country) || normalizeCountryCode(account.country);
    if (!country) country = countryForMarketCode(legacyMarket, marketRows);
    if (!country) {
      // Backfill from the latest device's last known country, when there is one.
      const deviceRows = await repo.listDevices(account.id);
      country = normalizeCountryCode(deviceRows[0]?.last_country);
    }
    if (!market) market = resolveMarketForCountry(country, marketRows);
    if (!country) country = countryForMarketCode(market?.code ?? legacyMarket, marketRows);

    const accountPatch = {};
    if (!account.country && country) accountPatch.country = country;
    if (!account.market_code && market) accountPatch.market_code = market.code;
    if (!account.currency && market?.currency) accountPatch.currency = market.currency;
    if (!account.billing_entity_id && market?.billing_entity_id) {
      accountPatch.billing_entity_id = market.billing_entity_id;
    }
    if (Object.keys(accountPatch).length) {
      account = await repo.updateAccount(account.id, accountPatch);
    }

    const userPatch = {
      account_id: account.id,
      country: account.country || country,
      market_code: account.market_code || market?.code || "",
      last_login_at: now,
    };
    if (user.user_type !== "staff") userPatch.user_type = "subscriber";
    await repo.updateUser(user.id, userPatch);
  }

  const [profileRows, avatarRows, ratingRows, billingRow, profileLimit] = await Promise.all([
    repo.listProfiles(account.id),
    repo.listAvatars(),
    repo.listRatings(),
    repo.getBilling(account.billing_entity_id),
    readNumberSetting(repo, "profiles.max_per_account"),
  ]);

  return {
    account: {
      ...account,
      billing_entity_name: billingRow?.legal_name ?? null,
      max_profiles: profileLimit,
    },
    profiles: profileRows.map((row) => profileView(row, avatarRows, ratingRows)),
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
    const body = await readBody(req);
    const repo = createRepository(base44);
    const data = await bootstrapAccount(repo, user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});