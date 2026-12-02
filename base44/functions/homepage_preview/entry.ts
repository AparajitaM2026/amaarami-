import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, validation } from "../../shared/accounts.ts";
import { createDiscoveryRepository, DEFAULT_PLAN_TIER } from "../../shared/discovery.ts";
import { loadHomeView, normalizeCountry } from "../../shared/discoveryView.ts";

/**
 * homepage_preview — the exact home page for a country, profile type and plan.
 * Uses the same builder as catalog_getHome, so the preview cannot drift.
 *
 * Contract: POST /api/v1/admin/homepage/preview
 * Permission: homepage_rows.view
 */

// ===== LOGIC (portable) =====
export async function previewHomepage(repo, guard, input) {
  await guard("homepage_rows", "view");

  const profileType = input?.profile_type === "kids" ? "kids" : "adult";
  const country = normalizeCountry(input?.country);
  const tier = Number(input?.plan_tier);
  const planTier = Number.isFinite(tier) && tier > 0 ? tier : DEFAULT_PLAN_TIER;

  const { banners, rows } = await loadHomeView(repo, {
    country,
    plan_tier: planTier,
    profile: { is_kids: profileType === "kids", maturity_rating_id: "", ui_language: "en" },
    language: "en",
  });

  return { country, plan_tier: planTier, profile_type: profileType, banners, rows };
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
    if (!body?.country) throw validation("Choose a country.");
    const data = await previewHomepage(
      createRepository(base44),
      createPermissionGuard(base44, user),
      body,
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});