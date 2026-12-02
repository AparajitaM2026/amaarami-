import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createDiscoveryRepository } from "../../shared/discovery.ts";
import { loadHomeView, resolveProfileContext } from "../../shared/discoveryView.ts";
import { createLiveRepository, liveChannelItems, liveNowItems } from "../../shared/live.ts";

/**
 * catalog_getHome — the subscriber home page for one profile: the hero banners
 * and every row the profile may see, empty rows already removed.
 *
 * Contract: GET /api/v1/catalog/home?profile_id=&dev_country=
 * Permission: signed_in (the profile must belong to the caller's account)
 */

// ===== LOGIC (portable) =====
export async function getHome(repo, user, input, liveRepo = null) {
  const context = await resolveProfileContext(repo, user, input);
  // Only the live rows need channels; no other row pays for these queries.
  let liveItems = [];
  let liveChannelTiles = [];
  if (liveRepo) {
    const isStaff = String(user?.user_type ?? "") === "staff" || user?.role === "admin";
    const [nowItems, ratings, environmentSetting] = await Promise.all([
      liveNowItems(liveRepo, {
        country: context.country,
        plan_tier: context.plan_tier,
        isKids: context.is_kids,
      }),
      repo.listRatings(),
      liveRepo.getSetting("app.environment"),
    ]);
    liveItems = nowItems;
    liveChannelTiles = await liveChannelItems(liveRepo, {
      country: context.country,
      tier: context.plan_tier,
      entitled: Number(context.plan_tier) > 0,
      signedIn: Boolean(user?.id),
      isStaff,
      profile: context.profile,
      ratings,
      isKids: context.is_kids,
      environment: String(environmentSetting?.value ?? "development"),
    });
  }
  const { banners, rows } = await loadHomeView(repo, {
    country: context.country,
    plan_tier: context.plan_tier,
    profile: context.profile,
    language: context.language,
    liveItems,
    liveChannelItems: liveChannelTiles,
  });

  return {
    country: context.country,
    plan_tier: context.plan_tier,
    is_kids: context.is_kids,
    banners,
    rows,
    is_empty: banners.length === 0 && rows.length === 0,
  };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createDiscoveryRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const data = await getHome(createRepository(base44), user, body, createLiveRepository(base44));
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});