import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse } from "../../shared/accounts.ts";
import { createDiscoveryRepository, indexArtwork, localisedName } from "../../shared/discovery.ts";
import { decorateBanners } from "../../shared/homepageAdmin.ts";
import { listResult } from "../../shared/list.ts";

/**
 * banners_list — every banner with the title it promotes and the artwork it
 * would show when no custom image is set.
 *
 * Contract: GET /api/v1/admin/banners
 * Permission: banners.view
 */

// ===== LOGIC (portable) =====
export async function listBanners(repo, guard) {
  await guard("banners", "view");

  const rows = await repo.listBanners();
  const titleIds = [...new Set(rows.map((row) => row.title_id).filter(Boolean))];
  const [titles, localizations, artworks] = await Promise.all([
    repo.listTitles({ id: { $in: titleIds.length ? titleIds : ["-"] } }, 500),
    repo.listLocalizationsByTitleIds(titleIds),
    repo.listArtworksByOwnerIds("title", titleIds),
  ]);
  const artwork = indexArtwork(artworks);

  const decoratedTitles = titles.map((title) => ({
    ...title,
    name: localisedName(title.id, localizations, "en", title.original_title),
    hero_url: artwork.get(title.id)?.hero || artwork.get(title.id)?.landscape || "",
  }));

  const ordered = [...rows].sort((left, right) => Number(left.sort_order) - Number(right.sort_order));
  return listResult(decorateBanners(ordered, { titles: decoratedTitles }), 1, ordered.length);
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
    const data = await listBanners(createRepository(base44), createPermissionGuard(base44, user));
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});