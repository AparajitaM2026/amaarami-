import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody, validation } from "../../shared/accounts.ts";
import { createDiscoveryRepository } from "../../shared/discovery.ts";
import {
  loadTitleContext,
  publishedAtMs,
  resolveProfileContext,
} from "../../shared/discoveryView.ts";
import { TITLE_TYPES } from "../../shared/catalogue.ts";

/**
 * catalog_browse — one title type, either a genre's grid or the genre rows.
 *
 * Contract: GET /api/v1/catalog/browse?type=&genre_id=&sort=&page=
 * Permission: signed_in
 */

const SORTS = Object.freeze(["popular", "newest", "a_z"]);
const PAGE_SIZE = 24;

// ===== LOGIC (portable) =====
export async function browseCatalogue(repo, user, input) {
  const account = await resolveProfileContext(repo, user, input);
  const type = String(input.type ?? "");
  if (!TITLE_TYPES.includes(type)) throw validation("Choose movies or series.");
  const sort = SORTS.includes(input.sort) ? input.sort : "popular";

  const context = await loadTitleContext(repo, {
    country: account.country,
    plan_tier: account.plan_tier,
    profile: account.profile,
    language: account.language,
  });

  const [genreLinks, genreRows] = await Promise.all([
    repo.listTitleGenresByTitleIds([...context.visibleIds]),
    repo.listGenres(),
  ]);

  const linksByTitle = new Map();
  for (const link of genreLinks) {
    if (!linksByTitle.has(link.title_id)) linksByTitle.set(link.title_id, []);
    linksByTitle.get(link.title_id).push(link.genre_id);
  }

  const ofType = [...context.visibleIds].filter((id) => context.byId.get(id)?.type === type);

  const sortIds = (ids) => {
    const rows = [...ids];
    if (sort === "a_z") return rows.sort((left, right) => context.nameOf(left).localeCompare(context.nameOf(right)));
    return rows.sort((left, right) => publishedAtMs(context.byId.get(right)) - publishedAtMs(context.byId.get(left)));
  };

  const genres = genreRows.map((row) => ({ id: row.id, name: row.name }));

  if (input.genre_id) {
    const ids = sortIds(ofType.filter((id) => (linksByTitle.get(id) ?? []).includes(input.genre_id)));
    const page = Math.max(1, Number(input.page) || 1);
    const start = (page - 1) * PAGE_SIZE;
    return {
      items: ids.slice(start, start + PAGE_SIZE).map((id) => context.cardFor(id)).filter(Boolean),
      total: ids.length,
      page,
      page_size: PAGE_SIZE,
      sort,
      genres,
      rows: [],
    };
  }

  const rows = [];
  for (const genre of genreRows) {
    const ids = sortIds(ofType.filter((id) => (linksByTitle.get(id) ?? []).includes(genre.id))).slice(0, 20);
    if (!ids.length) continue;
    rows.push({
      id: `genre-${genre.id}`,
      name: genre.name,
      row_type: "genre",
      genre_id: genre.id,
      items: ids.map((id) => context.cardFor(id)).filter(Boolean),
    });
  }

  const allIds = sortIds(ofType);
  const page = Math.max(1, Number(input.page) || 1);
  const start = (page - 1) * PAGE_SIZE;

  return {
    items: allIds.slice(start, start + PAGE_SIZE).map((id) => context.cardFor(id)).filter(Boolean),
    total: allIds.length,
    page,
    page_size: PAGE_SIZE,
    sort,
    genres,
    rows,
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
    const data = await browseCatalogue(createRepository(base44), user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});