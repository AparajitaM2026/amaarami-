import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, notFound } from "../../shared/accounts.ts";
import {
  createCatalogueRepository,
  availableTransitions,
  moduleForType,
  readinessChecklist,
} from "../../shared/catalogue.ts";

/**
 * title_get — one title with everything the editor needs.
 *
 * Contract: GET /api/v1/admin/titles/{id} → Title + localisations, genres, tags,
 *   credits, seasons, history, readiness and the allowed transitions
 * Permission: titles.view (movies) / series.view (series)
 */

// ===== LOGIC (portable) =====
export async function getTitle(repo, guard, input) {
  const title = await repo.getTitle(String(input?.id ?? ""));
  if (!title || title.deleted_at) throw notFound("That title no longer exists.");
  await guard(moduleForType(title.type), "view");

  const [localizations, genreLinks, tagLinks, creditRows, seasons, episodes, history, genreRows, tagRows, ratings] =
    await Promise.all([
      repo.listLocalizations(title.id),
      repo.listTitleGenres(title.id),
      repo.listTitleTags(title.id),
      repo.listTitleCredits(title.id),
      repo.listSeasons(title.id),
      repo.listEpisodesByTitle(title.id),
      repo.listHistory("title", title.id),
      repo.listGenres(),
      repo.listTags({}),
      repo.listRatings(),
    ]);

  const genreById = new Map(genreRows.map((row) => [row.id, row]));
  const tagById = new Map(tagRows.map((row) => [row.id, row]));
  const ratingById = new Map(ratings.map((row) => [row.id, row]));

  const personIds = [...new Set(creditRows.map((row) => row.person_id))];
  const people = personIds.length
    ? await repo.listPeople()
    : [];
  const personById = new Map(people.map((row) => [row.id, row]));

  const actorIds = [...new Set(history.map((row) => row.changed_by))].filter(Boolean);
  const actorRows = await repo.listUsersByIds(actorIds);
  const actorById = new Map(actorRows.map((row) => [row.id, row]));

  // Readiness now covers artwork, video and licence rights as well.
  const [artworks, titleAssets, episodeAssets, licenceWindows] = await Promise.all([
    repo.listArtworksByOwners("title", [title.id]),
    repo.listVideoAssetsByOwnerIds("title", [title.id]),
    repo.listVideoAssetsByOwnerIds("episode", episodes.map((row) => row.id)),
    repo.listLicenceWindowsByTitleIds([title.id]),
  ]);

  return {
    ...title,
    maturity_code: ratingById.get(title.maturity_rating_id)?.code ?? "",
    localizations,
    genres: genreLinks.map((row) => ({
      genre_id: row.genre_id,
      is_primary: row.is_primary === true,
      name: genreById.get(row.genre_id)?.name ?? "",
      slug: genreById.get(row.genre_id)?.slug ?? "",
    })),
    tags: tagLinks.map((row) => ({
      tag_id: row.tag_id,
      name: tagById.get(row.tag_id)?.name ?? "",
      tag_type: tagById.get(row.tag_id)?.tag_type ?? "",
    })),
    credits: creditRows.map((row) => ({
      ...row,
      name: personById.get(row.person_id)?.name ?? "",
      photo_url: personById.get(row.person_id)?.photo_url ?? "",
    })),
    seasons: seasons.map((season) => ({
      ...season,
      episode_count: episodes.filter((row) => row.season_id === season.id).length,
    })),
    episode_total: episodes.length,
    history: history.map((row) => ({
      ...row,
      actor_name: actorById.get(row.changed_by)?.full_name || actorById.get(row.changed_by)?.email || row.changed_by,
    })),
    artwork_count: artworks.length,
    video_asset_count: titleAssets.length + episodeAssets.length,
    licence_window_count: licenceWindows.length,
    readiness: readinessChecklist({
      title,
      localizations,
      genres: genreLinks,
      seasons,
      episodes,
      artworks,
      videoAssets: [...titleAssets, ...episodeAssets],
      licenceWindows,
    }),
    transitions: availableTransitions(title.status),
    type_module: moduleForType(title.type),
  };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createCatalogueRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const data = await getTitle(createRepository(base44), createPermissionGuard(base44, user), body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});