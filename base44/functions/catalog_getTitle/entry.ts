import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody, validation } from "../../shared/accounts.ts";
import { createDiscoveryRepository } from "../../shared/discovery.ts";
import { loadTitleDetail, resolveProfileContext } from "../../shared/discoveryView.ts";

/**
 * catalog_getTitle — the public detail page for one title, already filtered by
 * the country, licence and profile rules.
 *
 * A title the profile may not see answers 404 with the reason code as the
 * message: not_found | not_published | not_available_in_country | maturity.
 *
 * Contract: GET /api/v1/catalog/titles/{slug}
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function getTitleDetail(repo, user, input) {
  const slug = String(input.slug ?? "").trim();
  const titleId = String(input.title_id ?? "").trim();
  if (!slug && !titleId) throw validation("Which title?");
  const account = await resolveProfileContext(repo, user, input);

  return loadTitleDetail(
    repo,
    {
      country: account.country,
      plan_tier: account.plan_tier,
      profile: account.profile,
      language: account.language,
    },
    slug,
    titleId,
  );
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
    const data = await getTitleDetail(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});