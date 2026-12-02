import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse } from "../../shared/accounts.ts";
import { auditRow } from "../../shared/catalogue.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import {
  SAMPLE_LICENSOR_NAME,
  SAMPLE_PEOPLE,
  SAMPLE_PREFIX,
} from "../../shared/catalogueSamples.ts";

/**
 * catalogue_deleteSamples — development only. Removes everything the sample
 * loader created: titles on the "sample-" prefix with their artwork, video
 * assets, subtitles, audio, licence windows, localisations, genres, tags,
 * credits, seasons, episodes and status history — plus the sample licensor and
 * the sample people nobody is credited on any more.
 *
 * Contract: DELETE /api/v1/dev/catalogue/samples → { deleted }
 * Permission: settings.create
 */

// ===== LOGIC (portable) =====
export async function deleteSamples(repo, guard, user, req) {
  await guard("settings", "create");

  const titles = await repo.listTitlesBySlugPrefix(SAMPLE_PREFIX);
  const titleIds = titles.map((row) => row.id);
  const seasons = titleIds.length ? await repo.listSeasonsByTitleIds(titleIds) : [];
  const episodes = titleIds.length ? await repo.listEpisodesByTitleIds(titleIds) : [];
  const episodeIds = episodes.map((row) => row.id);

  const titleAssets = titleIds.length
    ? await repo.listVideoAssetsByOwnerIds("title", titleIds)
    : [];
  const episodeAssets = episodeIds.length
    ? await repo.listVideoAssetsByOwnerIds("episode", episodeIds)
    : [];
  const assetIds = [...titleAssets, ...episodeAssets].map((row) => row.id);

  if (assetIds.length) {
    await repo.deleteSubtitlesByAssetIds(assetIds);
    await repo.deleteAudioByAssetIds(assetIds);
  }

  if (titleIds.length) {
    await repo.deleteHistoryForEntities("episode", episodeIds);
    await repo.deleteHistoryForEntities("season", seasons.map((row) => row.id));
    await repo.deleteHistoryForEntities("title", titleIds);
    await repo.deleteLocalizationsByTitleIds(titleIds);
    await repo.deleteTitleGenresByTitleIds(titleIds);
    await repo.deleteTitleTagsByTitleIds(titleIds);
    await repo.deleteTitleCreditsByTitleIds(titleIds);
    await repo.deleteArtworksForOwners("title", titleIds);
    await repo.deleteArtworksForOwners("season", seasons.map((row) => row.id));
    await repo.deleteArtworksForOwners("episode", episodeIds);
    await repo.deleteVideoAssetsForOwners("title", titleIds);
    await repo.deleteVideoAssetsForOwners("episode", episodeIds);
    await repo.deleteLicenceWindowsByTitleIds(titleIds);
    await repo.deleteEpisodesByTitleIds(titleIds);
    await repo.deleteSeasonsByIds(seasons.map((row) => row.id));
    await repo.deleteTitlesByIds(titleIds);
  }

  let peopleRemoved = 0;
  const sampleNames = new Set(SAMPLE_PEOPLE.map((row) => row.name));
  const peopleRows = await repo.listPeople();
  for (const person of peopleRows.filter((row) => sampleNames.has(row.name))) {
    const credits = await repo.listCreditsByPerson(person.id);
    if (credits.length) continue;
    await repo.deletePerson(person.id);
    peopleRemoved += 1;
  }

  let licensorsRemoved = 0;
  const licensor = await repo.findLicensorByName(SAMPLE_LICENSOR_NAME);
  if (licensor) {
    const windows = await repo.listWindowsByLicensor(licensor.id);
    if (!windows.length) {
      await repo.deleteLicensor(licensor.id);
      licensorsRemoved = 1;
    }
  }

  const deleted = {
    titles: titleIds.length,
    seasons: seasons.length,
    episodes: episodeIds.length,
    video_assets: assetIds.length,
    licence_windows: titleIds.length,
    licensors: licensorsRemoved,
    people: peopleRemoved,
  };

  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.samples.delete",
      entity_type: "Title",
      after: deleted,
    }),
  );

  return { deleted };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createMediaRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const data = await deleteSamples(
      createRepository(base44),
      createPermissionGuard(base44, user),
      user,
      req,
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});