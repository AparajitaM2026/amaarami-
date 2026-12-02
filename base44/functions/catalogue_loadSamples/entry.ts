import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse } from "../../shared/accounts.ts";
import {
  auditRow,
  createCatalogueRepository,
  historyRow,
  seedCatalogueReference,
} from "../../shared/catalogue.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import {
  SAMPLE_EPISODE_NAMES,
  SAMPLE_FALLBACK_HLS_URL,
  SAMPLE_LICENSOR_NAME,
  SAMPLE_PEOPLE,
  SAMPLE_PREFIX,
  SAMPLE_SUBTITLE_URL,
  SAMPLE_TITLES,
  sampleArtworkUrl,
} from "../../shared/catalogueSamples.ts";

/**
 * catalogue_loadSamples — development only. Four movies and two series, all on
 * the "sample-" prefix, draft, worldwide, each with a poster, a landscape, a
 * ready main video, an English subtitle and a one-year worldwide licence.
 *
 * Contract: POST /api/v1/dev/catalogue/samples → { created, skipped }
 * Permission: settings.create
 */

// ===== LOGIC (portable) =====
export async function loadSamples(repo, guard, user, req) {
  await guard("settings", "create");
  const reference = await seedCatalogueReference(repo);

  const genreRows = await repo.listGenres();
  const genreByName = new Map(genreRows.map((row) => [row.name, row]));
  const ratingRows = await repo.listRatings();
  const rating =
    ratingRows.find((row) => String(row.code ?? "").includes("13")) ?? ratingRows[0] ?? null;

  const streamUrl = await repo.getSettingValue("dev.sample_hls_url", SAMPLE_FALLBACK_HLS_URL);

  const peopleRows = await repo.listPeople();
  const personByName = new Map(peopleRows.map((row) => [row.name, row]));
  let createdPeople = 0;
  for (const seed of SAMPLE_PEOPLE) {
    if (personByName.has(seed.name)) continue;
    const person = await repo.createPerson({ ...seed, photo_key: "", photo_url: "" });
    personByName.set(seed.name, person);
    createdPeople += 1;
  }

  let licensor = await repo.findLicensorByName(SAMPLE_LICENSOR_NAME);
  if (!licensor) {
    licensor = await repo.createLicensor({
      name: SAMPLE_LICENSOR_NAME,
      contact_name: "Sample Rights Desk",
      contact_email: "",
      country: "",
      contract_ref: "SAMPLE-001",
      royalty_model: "flat_fee",
      royalty_rate_bps: 0,
      status: "active",
    });
  }

  const existing = await repo.listTitlesBySlugPrefix(SAMPLE_PREFIX);
  const existingSlugs = new Set(existing.map((row) => row.slug));

  const created = {
    titles: 0,
    seasons: 0,
    episodes: 0,
    artworks: 0,
    video_assets: 0,
    subtitles: 0,
    licence_windows: 0,
  };
  const skipped = [];

  const startsAt = new Date();
  const endsAt = new Date(startsAt.getTime() + 365 * 24 * 60 * 60 * 1000);

  for (const sample of SAMPLE_TITLES) {
    if (existingSlugs.has(sample.slug)) {
      skipped.push(sample.slug);
      continue;
    }

    const title = await repo.createTitle({
      type: sample.type,
      slug: sample.slug,
      original_title: sample.original_title,
      release_year: sample.release_year,
      runtime_min: sample.type === "movie" ? sample.runtime_min : null,
      maturity_rating_id: rating?.id ?? "",
      original_language_code: "en",
      status: "draft",
      publish_at: null,
      unpublish_at: null,
      territory_mode: "allow",
      territories: [],
      min_plan_tier: 1,
      is_original: true,
      intro_start_sec: 0,
      intro_end_sec: null,
      credits_start_sec: null,
    });

    await repo.createLocalization({
      title_id: title.id,
      language_code: "en",
      name: sample.original_title,
      synopsis_short: sample.synopsis_short,
      synopsis_long: sample.synopsis_long,
      tagline: sample.tagline,
    });

    const genreLinks = sample.genres
      .map((name, index) => {
        const genre = genreByName.get(name);
        return genre ? { title_id: title.id, genre_id: genre.id, is_primary: index === 0 } : null;
      })
      .filter(Boolean);
    if (genreLinks.length) await repo.createTitleGenres(genreLinks);

    const credits = [];
    const director = personByName.get(sample.director);
    if (director) {
      credits.push({ person_id: director.id, credit_role: "director", character_name: "", sort_order: 1 });
    }
    for (const name of sample.cast ?? []) {
      const person = personByName.get(name);
      if (person) {
        credits.push({
          person_id: person.id,
          credit_role: "actor",
          character_name: "",
          sort_order: credits.length + 1,
        });
      }
    }
    const composer = personByName.get("Luca Ferri");
    if (composer && !credits.some((row) => row.person_id === composer.id)) {
      credits.push({
        person_id: composer.id,
        credit_role: "music",
        character_name: "",
        sort_order: credits.length + 1,
      });
    }
    if (credits.length) {
      await repo.createTitleCredits(credits.map((row) => ({ title_id: title.id, ...row })));
    }

    await repo.createHistory(
      historyRow({
        entity_type: "title",
        entity_id: title.id,
        from_status: "",
        to_status: "draft",
        changed_by: user?.id,
        comment: "Sample title loaded.",
      }),
    );
    created.titles += 1;

    // Artwork: a primary poster and a primary landscape for every sample title.
    await repo.createArtwork({
      owner_type: "title",
      owner_id: title.id,
      artwork_type: "poster",
      language_code: "",
      image_key: sample.poster,
      image_url: sampleArtworkUrl(sample.poster),
      width: 1000,
      height: 1500,
      is_primary: true,
    });
    await repo.createArtwork({
      owner_type: "title",
      owner_id: title.id,
      artwork_type: "landscape",
      language_code: "",
      image_key: sample.landscape,
      image_url: sampleArtworkUrl(sample.landscape),
      width: 1920,
      height: 1080,
      is_primary: true,
    });
    created.artworks += 2;

    // A worldwide licence for one year.
    await repo.createLicenceWindow({
      title_id: title.id,
      licensor_id: licensor.id,
      start_at: startsAt.toISOString(),
      end_at: endsAt.toISOString(),
      territories: [],
      is_exclusive: false,
      allowed_plan_tiers: [],
      notes: "Sample worldwide licence, one year.",
    });
    created.licence_windows += 1;

    const firstAssetId = { value: "" };

    if (sample.type === "series") {
      for (let number = 1; number <= (sample.seasons ?? 2); number += 1) {
        const season = await repo.createSeason({
          title_id: title.id,
          season_number: number,
          name: `Season ${number}`,
          synopsis: sample.synopsis_short,
          release_year: sample.release_year + number - 1,
          status: "draft",
        });
        created.seasons += 1;
        for (let index = 0; index < SAMPLE_EPISODE_NAMES.length; index += 1) {
          const episode = await repo.createEpisode({
            season_id: season.id,
            title_id: title.id,
            episode_number: index + 1,
            name: SAMPLE_EPISODE_NAMES[index],
            synopsis: "",
            runtime_min: 42 + index * 3,
            video_asset_id: "",
            intro_start_sec: 0,
            intro_end_sec: null,
            credits_start_sec: null,
            release_at: null,
            status: "draft",
          });
          created.episodes += 1;

          const asset = await repo.createVideoAsset({
            owner_type: "episode",
            owner_id: episode.id,
            asset_role: "main",
            provider: "simulator",
            provider_asset_id: `sim_sample_${episode.id}`,
            playback_ref: streamUrl,
            status: "ready",
            duration_sec: (42 + index * 3) * 60,
            has_drm: false,
            max_resolution: "1080p",
            error_message: "",
            is_simulated: true,
          });
          await repo.updateEpisode(episode.id, { video_asset_id: asset.id });
          created.video_assets += 1;
          if (!firstAssetId.value) firstAssetId.value = asset.id;
        }
      }
    } else {
      const asset = await repo.createVideoAsset({
        owner_type: "title",
        owner_id: title.id,
        asset_role: "main",
        provider: "simulator",
        provider_asset_id: `sim_sample_${title.id}`,
        playback_ref: streamUrl,
        status: "ready",
        duration_sec: (sample.runtime_min ?? 100) * 60,
        has_drm: false,
        max_resolution: "1080p",
        error_message: "",
        is_simulated: true,
      });
      created.video_assets += 1;
      firstAssetId.value = asset.id;
    }

    if (firstAssetId.value) {
      await repo.createSubtitle({
        video_asset_id: firstAssetId.value,
        language_code: "en",
        kind: "subtitles",
        file_key: "sample-en.vtt",
        file_url: SAMPLE_SUBTITLE_URL,
        format: "vtt",
        is_default: true,
        status: "ready",
      });
      created.subtitles += 1;
    }
  }

  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.samples.load",
      entity_type: "Title",
      after: { created, skipped, people: createdPeople },
    }),
  );

  return { created: { ...created, people: createdPeople, ...reference }, skipped };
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
    const data = await loadSamples(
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