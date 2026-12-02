import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody, validation } from "../../shared/accounts.ts";
import { createDiscoveryRepository, NEW_WINDOW_DAYS } from "../../shared/discovery.ts";
import {
  loadTitleContext,
  publishedAtMs,
  resolveProfileContext,
} from "../../shared/discoveryView.ts";

/**
 * catalog_newAndPopular — the three tabs of that page.
 *
 * Contract: GET /api/v1/catalog/new-and-popular?tab=new|coming_soon|top10
 * Permission: signed_in
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const TABS = Object.freeze(["new", "coming_soon", "top10"]);

// ===== LOGIC (portable) =====
export async function newAndPopular(repo, user, input) {
  const account = await resolveProfileContext(repo, user, input);
  const tab = TABS.includes(input.tab) ? input.tab : "new";

  const context = await loadTitleContext(repo, {
    country: account.country,
    plan_tier: account.plan_tier,
    profile: account.profile,
    language: account.language,
  });

  if (tab === "coming_soon") {
    // Every upcoming title for this visitor, soonest release first. The card
    // carries is_upcoming and release_date, so it is never playable.
    const items = [...context.upcomingIds]
      .map((id) => context.byId.get(id))
      .filter(Boolean)
      .sort((left, right) => publishedAtMs(left) - publishedAtMs(right))
      .map((row) => context.cardFor(row.id, { isNew: false }))
      .filter(Boolean);

    return { tab, items, total: items.length, page: 1, page_size: items.length };
  }

  const ids = [...context.visibleIds];
  const now = Date.now();

  const ordered =
    tab === "new"
      ? ids
          .filter((id) => now - publishedAtMs(context.byId.get(id)) <= NEW_WINDOW_DAYS * DAY_MS)
          .sort((left, right) => publishedAtMs(context.byId.get(right)) - publishedAtMs(context.byId.get(left)))
      : ids
          .sort((left, right) => publishedAtMs(context.byId.get(right)) - publishedAtMs(context.byId.get(left)))
          .slice(0, 10);

  const items = ordered
    .map((id, index) => context.cardFor(id, tab === "top10" ? { rank: index + 1 } : {}))
    .filter(Boolean);

  return { tab, items, total: items.length, page: 1, page_size: items.length };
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
    if (body?.tab && !TABS.includes(body.tab)) throw validation("Unknown tab.");
    const data = await newAndPopular(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});