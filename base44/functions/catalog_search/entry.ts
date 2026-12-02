import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createDiscoveryRepository } from "../../shared/discovery.ts";
import { resolveProfileContext, searchTitles } from "../../shared/discoveryView.ts";

/**
 * catalog_search — title, cast and genre search with ranked results.
 *
 * Contract: GET /api/v1/catalog/search?q=&type=&genre_id=&language=&year_from=&year_to=&page=
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function searchCatalogue(repo, user, input) {
  const account = await resolveProfileContext(repo, user, input);
  return searchTitles(
    repo,
    {
      country: account.country,
      plan_tier: account.plan_tier,
      profile: account.profile,
      language: account.language,
    },
    input,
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
    const data = await searchCatalogue(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});