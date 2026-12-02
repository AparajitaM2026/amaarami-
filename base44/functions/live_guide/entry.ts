import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authenticate, failureResponse, readBody } from "../../shared/accounts.ts";
import { num } from "../../shared/playback.ts";
import { createEntitlementReader } from "../../shared/entitlements.ts";
import {
  channelView,
  countryDecision,
  createLiveRepository,
  inContract,
  liveAccess,
} from "../../shared/live.ts";

/**
 * live_guide — the public Live TV guide.
 *
 * Signed-out visitors see the channel list and are told to subscribe; the
 * response carries no stream URL at any point (channelView never has one). Kids
 * profiles only ever receive kids channels, and a channel that is outside its
 * contract, outside its countries, or a test channel in production is dropped.
 *
 * Contract: POST /api/v1/live/guide → channels with now/next and access state
 * Permission: public
 */
export async function buildGuide({ user, liveRepo, lookup, input, nowMs = Date.now() }) {
  const environmentSetting = await liveRepo.getSetting("app.environment");
  const environment = String(environmentSetting?.value ?? "development");
  const channels = await liveRepo.listActiveChannels();

  let profile = null;
  let account = null;
  let entitled = false;
  let isStaff = false;
  let tier = 0;

  if (user?.id) {
    isStaff = String(user.user_type ?? "") === "staff" || user.role === "admin";
    const requestedId = String(input?.profile_id ?? "").trim();
    if (requestedId) {
      const candidate = await lookup.profile(requestedId);
      if (candidate && !candidate.deleted_at) {
        const owner = await lookup.accountById(candidate.account_id);
        if (owner && owner.owner_user_id === user.id) {
          profile = candidate;
          account = owner;
        }
      }
    }
    if (!account) {
      account = await lookup.accountForUser(user.id);
      if (account) profile = await lookup.primaryProfile(account.id);
    }
    if (account) {
      const entitlement = await lookup.entitlement(account.id);
      entitled = Boolean(entitlement?.is_entitled);
      tier = num(entitlement?.tier_rank, 0);
      if (!entitled && isStaff) {
        const assumed = await liveRepo.getSetting("catalogue.assumed_plan_tier");
        tier = num(assumed?.value, 3);
      }
    }
  }

  const country = String(input?.country ?? account?.country ?? "").toUpperCase();
  const ratings = await lookup.ratings();
  const fromIso = new Date(nowMs - 2 * 3600000).toISOString();
  const toIso = new Date(nowMs + 12 * 3600000).toISOString();

  const rows = [];
  for (const channel of channels.slice(0, 40)) {
    if (!inContract(channel, nowMs)) continue;
    if (channel.is_test && environment === "production") continue;
    if (profile?.is_kids && !channel.is_kids) continue;
    if (!countryDecision(channel, country).allowed) continue;

    const access = liveAccess({
      channel,
      signedIn: Boolean(user?.id),
      entitled,
      isStaff,
      tier,
      profile,
      ratings,
    });

    const programmes = await liveRepo.listProgrammesBetween(channel.id, fromIso, toIso);
    rows.push({
      ...channelView(channel, { programmes, atMs: nowMs }),
      access,
      min_plan_tier: num(channel.min_plan_tier, 1),
    });
  }

  return {
    channels: rows,
    categories: Array.from(new Set(rows.map((row) => row.category))),
    signed_in: Boolean(user?.id),
    has_profile: Boolean(profile?.id),
    kids_profile: Boolean(profile?.is_kids),
    environment,
  };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    let user = null;
    try {
      user = await authenticate(base44);
    } catch {
      user = null; // the guide is browsable without an account
    }
    const body = await readBody(req);
    const db = base44.asServiceRole.entities;
    const lookup = {
      profile: (id) => db.Profile.get(id).catch(() => null),
      accountById: (id) => db.Account.get(id).catch(() => null),
      async accountForUser(userId) {
        const rows = await db.Account.filter({ owner_user_id: userId }, "-created_date", 1).catch(() => []);
        return rows[0] ?? null;
      },
      async primaryProfile(accountId) {
        const rows = await db.Profile.filter(
          { account_id: accountId, is_archived: { $ne: true } },
          "-is_primary",
          1,
        ).catch(() => []);
        return rows[0] ?? null;
      },
      ratings: () => db.MaturityRating.list("-min_age", 50).catch(() => []),
      entitlement: (accountId) => createEntitlementReader(base44)(accountId).catch(() => null),
    };
    const data = await buildGuide({
      user,
      liveRepo: createLiveRepository(base44),
      lookup,
      input: body ?? {},
    });
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});