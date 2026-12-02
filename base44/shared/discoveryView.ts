/**
 * Discovery view assembly — turns repository rows into the exact JSON the
 * subscriber pages and the admin homepage preview render.
 *
 * Pure functions plus repository calls: no page and no component touches this.
 */
import { isAvailableInCountry, nowIso } from "./catalogue.ts";
import { forbidden, notFound, unauthenticated, validation } from "./accounts.ts";
import {
  ASSUMED_PLAN_TIER_KEY,
  DEFAULT_PLAN_TIER,
  MORE_LIKE_THIS_LIMIT,
  NEW_WINDOW_DAYS,
  SEARCH_PAGE_SIZE,
  buildBanners,
  buildCard,
  buildRows,
  indexArtwork,
  isTitleUpcoming,
  localisedName,
  profileMaturityLimit,
  visibleToProfile,
} from "./discovery.ts";

function groupBy(rows, key) {
  const map = new Map();
  for (const row of rows ?? []) {
    if (!map.has(row[key])) map.set(row[key], []);
    map.get(row[key]).push(row);
  }
  return map;
}

function toMs(value) {
  if (!value) return NaN;
  const text = String(value);
  return Date.parse(/(z|[+-]\d\d:?\d\d)$/i.test(text) ? text : `${text}Z`);
}

export function normalizeCountry(value) {
  return String(value ?? "").trim().toUpperCase();
}

/** Up to three automatic hero slides when no banner is valid for the visitor. */
export const AUTO_BANNERS_LIMIT = 3;

/** The title's short synopsis in the profile's language, English as fallback. */
function localisedSynopsis(titleId, localizations, language) {
  const rows = (localizations ?? []).filter((row) => row.title_id === titleId);
  const match =
    rows.find((row) => row.language_code === language) ??
    rows.find((row) => row.language_code === "en");
  return String(match?.synopsis_short || match?.synopsis_long || "").trim();
}

function publishedMs(title) {
  const at = toMs(title?.publish_at || title?.updated_date || title?.created_date);
  return Number.isFinite(at) ? at : 0;
}

/** The caller's profile, its account (owned by this user) and the plan tier. */
export async function resolveProfileContext(repo, user, input = {}) {
  if (!user?.id) throw unauthenticated();
  const profileId = String(input.profile_id ?? "");
  if (!profileId) throw validation("Choose a profile first.");

  const profile = await repo.getProfile(profileId);
  if (!profile || profile.deleted_at) throw notFound("That profile no longer exists.");

  const account = await repo.getAccount(profile.account_id);
  if (!account || account.owner_user_id !== user.id) {
    throw forbidden("That profile is not on your account.");
  }

  // The subscription's plan decides the tier; 0 means no entitled subscription.
  // Staff keep the assumed-tier setting so they can preview locked titles.
  const isStaff = String(user.user_type ?? "") === "staff" || user.role === "admin";
  let planTier = await repo.getPlanTierForAccount(account.id);
  if (!planTier && isStaff) {
    const setting = await repo.getSetting(ASSUMED_PLAN_TIER_KEY);
    const settingTier = Number(setting?.value);
    planTier = Number.isFinite(settingTier) && settingTier > 0 ? settingTier : DEFAULT_PLAN_TIER;
  }

  return {
    profile,
    account,
    plan_tier: planTier,
    country: normalizeCountry(input.dev_country) || normalizeCountry(account.country),
    language: profile.ui_language || "en",
    is_kids: Boolean(profile.is_kids),
  };
}

/**
 * Loads everything the visibility rule needs in one round of batched queries
 * and resolves every title once.
 */
export async function loadTitleContext(repo, { country, plan_tier, profile, language = "en" }) {
  const now = nowIso();
  const ratings = await repo.listRatings();
  const all = await repo.listTitles({}, 500);
  const titles = all.filter((title) => !title.deleted_at);
  const titleIds = titles.map((title) => title.id);

  const [windowRows, artworkRows, localizationRows] = await Promise.all([
    repo.listLicenceWindowsByTitleIds(titleIds),
    repo.listArtworksByOwnerIds("title", titleIds),
    repo.listLocalizationsByTitleIds(titleIds),
  ]);

  const ratingById = new Map(ratings.map((row) => [row.id, row]));
  const windowsByTitle = groupBy(windowRows, "title_id");
  const artwork = indexArtwork(artworkRows);

  const byId = new Map();
  const visibleIds = new Set();
  const lockedIds = new Set();
  const upcomingIds = new Set();
  const reasonById = new Map();

  for (const row of titles) {
    const rating = ratingById.get(row.maturity_rating_id);
    const title = {
      ...row,
      maturity_code: rating?.code ?? "",
      maturity_min_age: Number(rating?.min_age) || 0,
    };
    byId.set(title.id, title);
    const windows = windowsByTitle.get(title.id) ?? [];
    const verdict = visibleToProfile(title, windows, {
      country,
      plan_tier,
      profile,
      ratings,
      now,
    });
    reasonById.set(title.id, verdict.reason);
    if (verdict.visible) {
      visibleIds.add(title.id);
      if (verdict.locked) lockedIds.add(title.id);
    } else if (
      isTitleUpcoming(title, windows, { country, plan_tier, profile, ratings, now })
    ) {
      // Promoted as coming soon: not playable, but listed with its date.
      upcomingIds.add(title.id);
    }
  }

  // A coming-soon card shows genres and a trailer button, so those are loaded
  // once for the upcoming titles only.
  const upcomingGenres = new Map();
  const upcomingTrailers = new Map();
  if (upcomingIds.size) {
    const ids = [...upcomingIds];
    const [links, genreRows, trailerRows] = await Promise.all([
      repo.listTitleGenresByTitleIds(ids),
      repo.listGenres(),
      repo.listVideoAssetsByOwnerIds(ids),
    ]);
    const genreById = new Map(genreRows.map((row) => [row.id, row.name]));
    for (const link of links) {
      const name = genreById.get(link.genre_id);
      if (!name) continue;
      if (!upcomingGenres.has(link.title_id)) upcomingGenres.set(link.title_id, []);
      upcomingGenres.get(link.title_id).push(name);
    }
    for (const asset of trailerRows) {
      if (asset.status !== "ready" || !asset.playback_ref) continue;
      if (!upcomingTrailers.has(asset.owner_id)) {
        upcomingTrailers.set(asset.owner_id, asset.playback_ref);
      }
    }
  }

  const nameOf = (titleId) =>
    localisedName(titleId, localizationRows, language, byId.get(titleId)?.original_title);

  const cardFor = (titleId, extra = {}) => {
    const title = byId.get(titleId);
    if (!title) return null;
    const upcoming = upcomingIds.has(titleId);
    return buildCard(title, {
      artwork,
      name: nameOf(titleId),
      locked: lockedIds.has(titleId),
      isUpcoming: upcoming,
      releaseDate: upcoming ? title.publish_at ?? null : null,
      synopsis: upcoming ? localisedSynopsis(titleId, localizationRows, language) : "",
      genres: upcoming ? (upcomingGenres.get(titleId) ?? []).slice(0, 3) : [],
      trailerUrl: upcoming ? (upcomingTrailers.get(titleId) ?? "") : "",
      ...extra,
    });
  };

  return {
    now,
    country,
    plan_tier,
    profile,
    language,
    ratings,
    titles,
    byId,
    visibleIds,
    lockedIds,
    upcomingIds,
    reasonById,
    artwork,
    localizationRows,
    windowsByTitle,
    nameOf,
    cardFor,
    isKids: Boolean(profile?.is_kids),
    max_min_age: profileMaturityLimit(profile, ratings),
  };
}

/** Episode numbering without a localisation lookup: "S1:E3". */
function seasonLabels(seasons) {
  const numberById = new Map((seasons ?? []).map((row) => [row.id, Number(row.season_number) || 1]));
  return (episode) =>
    `S${numberById.get(episode?.season_id) ?? 1}:E${Number(episode?.episode_number) || 1}`;
}

/**
 * Continue Watching, My List and Because you watched — each built from this
 * profile's own rows and already filtered by the visibility rule above.
 */
async function buildPersonalRows(repo, context, rowsData, ordered) {
  const map = new Map();
  const wanted = new Set(
    ordered.map((row) => row.row_type).filter((type) =>
      ["continue_watching", "my_list", "because_you_watched"].includes(type),
    ),
  );
  if (!wanted.size || !context?.profile?.id || typeof repo.listProgressByProfile !== "function") {
    return map;
  }

  const [progressRows, watchlistRows] = await Promise.all([
    repo.listProgressByProfile(context.profile.id),
    repo.listWatchlist(context.profile.id),
  ]);

  const watchedIds = new Set(progressRows.map((row) => row.title_id));
  const visibleCards = new Map();
  for (const id of context.visibleIds) {
    const card = context.cardFor(id);
    if (card) visibleCards.set(id, card);
  }

  /* ------------------------- Continue Watching ------------------------- */
  const progressTitles = [...watchedIds].filter((id) => visibleCards.has(id));
  const [episodes, seasons] = progressTitles.length
    ? await Promise.all([
        repo.listEpisodesByTitleIds(progressTitles),
        repo.listSeasonsByTitleIds(progressTitles),
      ])
    : [[], []];
  const label = seasonLabels(seasons);
  const playableEpisodes = episodes
    .filter((row) => row.status === "published")
    .filter((row) => {
      const release = toMs(row.release_at);
      return !Number.isFinite(release) || release <= Date.now();
    })
    .sort((left, right) => Number(left.episode_number) - Number(right.episode_number));

  const latestByTitle = new Map();
  for (const row of [...progressRows].sort(
    (left, right) => (toMs(right.last_watched_at) || 0) - (toMs(left.last_watched_at) || 0),
  )) {
    if (row.is_hidden_from_history) continue;
    if (!latestByTitle.has(row.title_id)) latestByTitle.set(row.title_id, row);
  }

  const continueItems = [];
  for (const [titleId, row] of latestByTitle) {
    const card = visibleCards.get(titleId);
    if (!card) continue;
    const titleEpisodes = playableEpisodes.filter((episode) => episode.title_id === titleId);
    const current = row.episode_id
      ? titleEpisodes.find((episode) => episode.id === row.episode_id)
      : null;

    let episode = current;
    let position = Number(row.position_sec) || 0;
    let percent = Number(row.percent_watched) || 0;
    let isNextUp = false;

    if (row.is_completed) {
      if (context.byId.get(titleId)?.type !== "series") continue;
      const index = current ? titleEpisodes.findIndex((item) => item.id === current.id) : -1;
      const next = index >= 0 ? titleEpisodes[index + 1] : null;
      if (!next) continue;
      episode = next;
      position = 0;
      percent = 0;
      isNextUp = true;
    }

    const duration = Number(row.duration_sec) || Number(episode?.runtime_min || 0) * 60;
    continueItems.push({
      ...card,
      progress: percent / 100,
      percent_watched: percent,
      position_sec: Math.round(position),
      duration_sec: Math.round(duration),
      episode_id: isNextUp ? episode?.id ?? "" : row.episode_id ?? "",
      episode_label: episode ? label(episode) : "",
      episode_name: episode?.name ?? "",
      time_left_min: duration > 0 ? Math.max(1, Math.round((duration - position) / 60)) : null,
      is_next_up: isNextUp,
      last_watched_at: row.last_watched_at ?? "",
    });
    if (continueItems.length >= 20) break;
  }

  /* ------------------------------- My List ----------------------------- */
  const listItems = watchlistRows
    .map((row) => {
      const id = row.title_id;
      const card =
        visibleCards.get(id) ??
        (context.upcomingIds.has(id) ? context.cardFor(id) : null);
      return card ? { ...card, added_at: row.created_date ?? "" } : null;
    })
    .filter(Boolean);

  /* -------------------------- Because you watched ---------------------- */
  const becauseRows = [];
  if (wanted.has("because_you_watched") && progressRows.length) {
    const [{ titleTags, tagRows }, sources] = await Promise.all([
      (async () => {
        const ids = [...context.visibleIds];
        const [links, tags] = await Promise.all([
          repo.listTitleTagsByTitleIds(ids),
          typeof repo.listTags === "function" ? repo.listTags() : Promise.resolve([]),
        ]);
        return { titleTags: links, tagRows: tags };
      })(),
      Promise.resolve(
        [...latestByTitle.values()]
          .sort(
            (left, right) =>
              (right.is_completed ? 1000 : Number(right.percent_watched) || 0) -
              (left.is_completed ? 1000 : Number(left.percent_watched) || 0),
          )
          .slice(0, 2),
      ),
    ]);

    const moodIds = new Set(
      (tagRows ?? []).filter((row) => row.tag_type === "mood").map((row) => row.id),
    );

    for (const source of sources) {
      const state = visibleCards.get(source.title_id);
      if (!state) continue;
      const sourceLinks = titleGenresFor(rowsData.titleGenres, source.title_id);
      const primary = sourceLinks.find((row) => row.is_primary) ?? sourceLinks[0];
      const candidateIds = new Set(
        primary
          ? rowsData.titleGenres
              .filter((row) => row.genre_id === primary.genre_id)
              .map((row) => row.title_id)
          : [],
      );
      const sourceMoods = new Set(
        (titleTags ?? [])
          .filter((row) => row.title_id === source.title_id && moodIds.has(row.tag_id))
          .map((row) => row.tag_id),
      );
      if (sourceMoods.size) {
        for (const row of titleTags ?? []) {
          if (sourceMoods.has(row.tag_id)) candidateIds.add(row.title_id);
        }
      }

      const items = [...candidateIds]
        .filter((id) => id !== source.title_id && !watchedIds.has(id))
        .map((id) => visibleCards.get(id))
        .filter(Boolean)
        .slice(0, 12);

      if (items.length) {
        becauseRows.push({
          source_title_id: source.title_id,
          because_of: state.name,
          items,
        });
      }
    }
  }

  for (const row of ordered) {
    if (row.row_type === "continue_watching") map.set(row.id, continueItems);
    if (row.row_type === "my_list") map.set(row.id, listItems);
    if (row.row_type === "because_you_watched") {
      map.set(
        row.id,
        becauseRows.map((entry, index) => ({
          id: `${row.id}-${index}`,
          name: "",
          row_type: "because_you_watched",
          because_of: entry.because_of,
          source_title_id: entry.source_title_id,
          is_kids_row: Boolean(row.is_kids_row),
          items: entry.items,
        })),
      );
    }
  }

  return map;
}

function titleGenresFor(links, titleId) {
  return (links ?? []).filter((row) => row.title_id === titleId);
}

/** Everything the home page and the preview panel show. */
export async function loadHomeView(repo, options) {
  const context = await loadTitleContext(repo, options);
  const recentFrom = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const recentTo = new Date().toISOString().slice(0, 10);
  const [rowRows, rowItems, collectionItems, titleGenres, bannerRows, titleStats] = await Promise.all([
    repo.listRows(),
    repo.listRowItems(),
    repo.listCollectionItems(),
    repo.listTitleGenresByTitleIds([...context.visibleIds]),
    repo.listBanners(),
    repo.listTitleStats(recentFrom, recentTo),
  ]);

  const rowsData = {
    titles: context.titles,
    titleGenres,
    collectionItems,
    rowItems,
    visibleIds: context.visibleIds,
    upcomingIds: context.upcomingIds,
    cardFor: context.cardFor,
    titleStats,
    now: context.now,
    country: context.country,
    isKids: context.isKids,
  };

  const ordered = [...rowRows].sort((left, right) => Number(left.sort_order) - Number(right.sort_order));
  const personalRows = await buildPersonalRows(repo, context, rowsData, ordered);
  // "Live now" is filled by the live service, not the catalogue: one entry per
  // configured row, keeping its own position and name.
  const liveItems = Array.isArray(options.liveItems) ? options.liveItems : [];
  // "Live TV" logo rows carry channel tiles, optionally one category only.
  const liveChannels = Array.isArray(options.liveChannelItems) ? options.liveChannelItems : [];
  for (const row of ordered) {
    if (row.row_type === "live_now" && liveItems.length) personalRows.set(row.id, liveItems);
    if (row.row_type === "live_channels" && liveChannels.length) {
      const list = row.live_category
        ? liveChannels.filter((item) => item.category === row.live_category)
        : liveChannels;
      personalRows.set(row.id, list.slice(0, Number(row.max_items) || 20));
    }
  }
  const rows = buildRows(ordered, { ...rowsData, personalRows });

  const synopsisFor = (titleId) =>
    localisedSynopsis(titleId, context.localizationRows, context.language);

  const bannerFor = (row) => {
    const title = context.byId.get(row.title_id);
    if (!title) return null;
    const art = context.artwork.get(row.title_id) ?? {};
    const name = context.nameOf(row.title_id);
    const headline = String(row.headline ?? "").trim() || name;
    if (!headline) return null;
    const image = row.image_url || art.hero || art.landscape || "";
    const mobileImage =
      row.mobile_image_url || art.mobile_hero || art.hero || art.landscape || "";
    // A slide never goes out without a title or an image.
    if (!image && !mobileImage) return null;
    return {
      id: row.id,
      title_id: row.title_id,
      slug: title.slug,
      title: name,
      headline,
      subheadline: String(row.subheadline ?? "").trim() || synopsisFor(row.title_id),
      cta_label: row.cta_label || "",
      cta_action: row.cta_action || "play",
      image_url: image,
      mobile_image_url: mobileImage,
      maturity_code: title.maturity_code,
      is_locked: context.lockedIds.has(row.title_id),
    };
  };

  const configured = buildBanners(bannerRows, {
    country: context.country,
    plan_tier: context.plan_tier,
    now: context.now,
    isKids: context.isKids,
    eligible: (titleId) => context.visibleIds.has(titleId),
    bannerFor,
  }).filter((banner) => banner && (banner.headline || banner.title) && banner.image_url);

  // No valid banner for this visitor: up to three automatic slides from the
  // most recently published visible titles that carry hero or landscape art.
  const automatic = [...context.visibleIds]
    .map((titleId) => context.byId.get(titleId))
    .filter((title) => title && title.status === "published")
    .sort((left, right) => publishedMs(right) - publishedMs(left))
    .map((title) => {
      const art = context.artwork.get(title.id) ?? {};
      const image = art.hero || art.landscape || "";
      if (!image) return null;
      const name = context.nameOf(title.id);
      if (!name) return null;
      return {
        id: `auto-${title.id}`,
        title_id: title.id,
        slug: title.slug,
        title: name,
        headline: name,
        subheadline: synopsisFor(title.id),
        cta_label: "",
        cta_action: "play",
        image_url: image,
        mobile_image_url: art.mobile_hero || image,
        maturity_code: title.maturity_code,
        is_locked: context.lockedIds.has(title.id),
        is_automatic: true,
      };
    })
    .filter(Boolean)
    .slice(0, AUTO_BANNERS_LIMIT);

  const banners = configured.length ? configured : automatic;

  return { banners, rows, context };
}

/* ============================== title detail =========================== */

export async function loadTitleDetail(repo, options, slug, lookupId = "") {
  const context = await loadTitleContext(repo, options);
  const title = lookupId
    ? context.byId.get(lookupId)
    : [...context.byId.values()].find((row) => row.slug === slug);
  if (!title) throw notFound("not_found");

  // An upcoming title opens its detail page: it is promoted, just not playable.
  const isUpcoming = context.upcomingIds.has(title.id);
  const reason = context.reasonById.get(title.id);
  if (reason && !isUpcoming) throw notFound(reason);

  const titleId = title.id;
  const [genreLinks, tagLinks, creditRows, seasonRows, episodeRows, trailerRows, genreRows] =
    await Promise.all([
      repo.listTitleGenresByTitleIds([titleId]),
      repo.listTitleTagsByTitleIds([titleId]),
      repo.listCreditsByTitleIds([titleId]),
      repo.listSeasonsByTitleIds([titleId]),
      repo.listEpisodesByTitleIds([titleId]),
      repo.listVideoAssetsByOwnerIds([titleId]),
      repo.listGenres(),
    ]);

  const personRows = await repo.listPeopleByIds(creditRows.map((row) => row.person_id));
  const peopleById = new Map(personRows.map((row) => [row.id, row]));
  const genreById = new Map(genreRows.map((row) => [row.id, row]));
  const art = context.artwork.get(titleId) ?? {};

  // An episode is visible once published and released; a season shows when it
  // still has at least one visible episode.
  const allSeasons = seasonRows.filter((row) => row.status !== "archived");
  const episodes = episodeRows.filter((row) => row.status === "published");
  const episodeArtwork = indexArtwork(
    await repo.listArtworksByOwnerIds("episode", episodes.map((row) => row.id)),
  );

  const primaryGenreLink = genreLinks.find((row) => row.is_primary) ?? genreLinks[0];
  const sameGenreIds = primaryGenreLink
    ? (await repo.listTitleGenresByGenre(primaryGenreLink.genre_id)).map((row) => row.title_id)
    : [];

  const visibleEpisode = (episode) => {
    // A coming-soon series lists its episodes up front, without play buttons.
    if (isUpcoming) return true;
    const release = toMs(episode.release_at);
    return !Number.isFinite(release) || release <= Date.now();
  };

  const seasons = allSeasons
    .sort((left, right) => Number(left.season_number) - Number(right.season_number))
    .map((season) => ({
      id: season.id,
      season_number: Number(season.season_number) || 0,
      name: season.name || "",
      episodes: episodes
        .filter((episode) => episode.season_id === season.id && visibleEpisode(episode))
        .sort((left, right) => Number(left.episode_number) - Number(right.episode_number))
        .map((episode) => ({
          id: episode.id,
          episode_number: Number(episode.episode_number) || 0,
          name: episode.name,
          synopsis: episode.synopsis ?? "",
          runtime_min: Number(episode.runtime_min) || null,
          thumbnail_url:
            episodeArtwork.get(episode.id)?.thumbnail ||
            episodeArtwork.get(episode.id)?.landscape ||
            art.landscape ||
            "",
        })),
    }))
    .filter((season) => season.episodes.length > 0);

  const cast = creditRows
    .filter((row) => row.credit_role === "actor")
    .sort((left, right) => Number(left.sort_order) - Number(right.sort_order))
    .map((row) => ({
      person_id: row.person_id,
      name: peopleById.get(row.person_id)?.name ?? "",
      character_name: row.character_name ?? "",
    }))
    .filter((row) => row.name)
    .slice(0, 6);

  const directors = creditRows
    .filter((row) => row.credit_role === "director")
    .map((row) => peopleById.get(row.person_id)?.name ?? "")
    .filter(Boolean);

  const writers = creditRows
    .filter((row) => row.credit_role === "writer")
    .map((row) => peopleById.get(row.person_id)?.name ?? "")
    .filter(Boolean);

  const localizations = context.localizationRows.filter((row) => row.title_id === titleId);
  const copy =
    localizations.find((row) => row.language_code === context.language) ??
    localizations.find((row) => row.language_code === "en") ??
    null;

  const trailer = trailerRows.find((row) => row.status === "ready");

  const moreLikeThis = [...new Set(sameGenreIds)]
    .filter((id) => id !== titleId && context.visibleIds.has(id))
    .slice(0, MORE_LIKE_THIS_LIMIT)
    .map((id) => context.cardFor(id))
    .filter(Boolean);

  return {
    title_id: titleId,
    slug: title.slug,
    type: title.type,
    name: context.nameOf(titleId),
    original_title: title.original_title,
    year: Number(title.release_year) || null,
    maturity_code: title.maturity_code,
    runtime_min: Number(title.runtime_min) || null,
    season_count: seasons.length,
    genres: genreLinks
      .map((link) => genreById.get(link.genre_id)?.name)
      .filter(Boolean),
    tags: tagLinks.map((link) => link.tag_id),
    cast,
    directors,
    writers,
    synopsis: copy?.synopsis_short ?? "",
    synopsis_long: copy?.synopsis_long || copy?.synopsis_short || "",
    logo_url: art.logo || "",
    backdrop_url: art.hero || art.landscape || "",
    mobile_backdrop_url: art.mobile_hero || art.hero || art.landscape || "",
    poster_url: art.poster || "",
    is_original: title.is_original === true,
    is_locked: context.lockedIds.has(titleId),
    is_upcoming: isUpcoming,
    release_date: isUpcoming ? title.publish_at ?? "" : "",
    trailer_url: trailer?.playback_ref ?? "",
    seasons,
    more_like_this: moreLikeThis,
  };
}

/* ============================== search ================================= */

function normalize(text) {
  return String(text ?? "").trim().toLowerCase();
}

/** exact 3 · starts with 2 · contains 1 · no match 0. */
export function matchScore(values, query) {
  let best = 0;
  for (const value of values) {
    const text = normalize(value);
    if (!text) continue;
    if (text === query) best = Math.max(best, 3);
    else if (text.startsWith(query)) best = Math.max(best, 2);
    else if (text.includes(query)) best = Math.max(best, 1);
  }
  return best;
}

export async function searchTitles(repo, options, input) {
  const query = normalize(input.q);
  const context = await loadTitleContext(repo, options);
  // Upcoming titles are searchable too; their card marks them as not playable.
  const visibleIds = [...context.visibleIds, ...context.upcomingIds];
  const [genreLinks, creditRows, genreRows] = await Promise.all([
    repo.listTitleGenresByTitleIds(visibleIds),
    repo.listCreditsByTitleIds(visibleIds),
    repo.listGenres(),
  ]);
  const peopleRows = await repo.listPeopleByIds(creditRows.map((row) => row.person_id));
  const peopleById = new Map(peopleRows.map((row) => [row.id, row]));
  const genreById = new Map(genreRows.map((row) => [row.id, row]));

  const castByTitle = groupBy(creditRows, "title_id");
  const genresByTitle = groupBy(genreLinks, "title_id");

  // The filter drawer needs these before the first keystroke.
  const reference = {
    genres: genreRows.map((row) => ({ id: row.id, name: row.name })),
    languages: [...new Set(context.titles.map((row) => row.original_language_code).filter(Boolean))]
      .sort()
      .map((code) => ({ code, name: String(code).toUpperCase() })),
    suggestions: genreRows.slice(0, 3).map((row) => ({ id: row.id, name: row.name })),
  };

  if (query.length < 2) {
    return { items: [], total: 0, page: 1, page_size: SEARCH_PAGE_SIZE, ...reference };
  }

  const scored = [];
  for (const titleId of visibleIds) {
    const title = context.byId.get(titleId);
    if (!title) continue;
    if (input.type && input.type !== title.type) continue;
    if (input.genre_id && !(genresByTitle.get(titleId) ?? []).some((row) => row.genre_id === input.genre_id)) {
      continue;
    }
    if (input.language && title.original_language_code !== input.language) continue;
    const year = Number(title.release_year) || 0;
    if (Number(input.year_from) && year < Number(input.year_from)) continue;
    if (Number(input.year_to) && year > Number(input.year_to)) continue;

    const castNames = (castByTitle.get(titleId) ?? [])
      .map((row) => peopleById.get(row.person_id)?.name)
      .filter(Boolean);
    const genreNames = (genresByTitle.get(titleId) ?? [])
      .map((row) => genreById.get(row.genre_id)?.name)
      .filter(Boolean);

    const score = matchScore(
      [context.nameOf(titleId), title.original_title, title.slug, ...castNames, ...genreNames],
      query,
    );
    if (!score) continue;
    scored.push({ titleId, score, name: context.nameOf(titleId) });
  }

  scored.sort((left, right) => right.score - left.score || left.name.localeCompare(right.name));

  const page = Math.max(1, Number(input.page) || 1);
  const size = Math.max(1, Number(input.page_size) || SEARCH_PAGE_SIZE);
  const start = (page - 1) * size;
  const items = scored.slice(start, start + size).map((row) => context.cardFor(row.titleId));

  return {
    items,
    total: scored.length,
    page,
    page_size: size,
    ...reference,
  };
}

/** The most recently published titles, for the browse and top-10 grids. */
export function cardsForTitles(context, titleIds) {
  return titleIds.map((id) => context.cardFor(id)).filter(Boolean);
}

export function publishedAtMs(title) {
  return toMs(title?.publish_at || title?.updated_date || title?.created_date);
}

export { NEW_WINDOW_DAYS, isAvailableInCountry };