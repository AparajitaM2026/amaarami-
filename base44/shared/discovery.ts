/**
 * Discovery — every rule that decides what a subscriber can see.
 *
 * The same functions serve the subscriber API (catalog_*) and the admin
 * homepage preview, so what staff preview is exactly what a subscriber gets.
 * Pure logic only: no Base44 import, no entity client. The repository at the
 * bottom of this file is the single place that touches entities.
 */
import { isAvailableInCountry, nowIso } from "./catalogue.ts";
import { topTitleIds, trendingTitleIds } from "./analytics.ts";

export const HOMEPAGE_ROW_TYPES = Object.freeze([
  "curated",
  "genre",
  "new",
  "coming_soon",
  "trending",
  "top10",
  "collection",
  "continue_watching",
  "my_list",
  "because_you_watched",
  "live_now",
  "live_channels",
  "shorts",
]);

export const BANNER_CTAS = Object.freeze(["play", "details"]);

/** A kids profile never sees anything above U/A 7+. */
export const KIDS_MAX_MIN_AGE = 7;

/** TODO: replaced by the subscription's plan tier in Prompt 8. */
export const ASSUMED_PLAN_TIER_KEY = "catalogue.assumed_plan_tier";
export const DEFAULT_PLAN_TIER = 3;

export const NEW_WINDOW_DAYS = 60;
export const MAX_BANNERS = 5;
export const MORE_LIKE_THIS_LIMIT = 12;
export const SEARCH_PAGE_SIZE = 24;

const DAY_MS = 24 * 60 * 60 * 1000;
const ARTWORK_FALLBACK_ORDER = ["poster", "landscape", "hero", "mobile_hero", "logo", "thumbnail"];

function toMs(value) {
  if (!value) return NaN;
  const text = String(value);
  const parsed = Date.parse(/(z|[+-]\d\d:?\d\d)$/i.test(text) ? text : `${text}Z`);
  return Number.isFinite(parsed) ? parsed : Date.parse(text);
}

function publishedAt(title) {
  return toMs(title?.publish_at || title?.updated_date || title?.created_date);
}

/* ============================== targeting =============================== */

/** Empty list = applies everywhere. */
export function targetsCountry(list, country) {
  const codes = (Array.isArray(list) ? list : []).map((code) => String(code).toUpperCase());
  if (!codes.length) return true;
  const code = String(country ?? "").toUpperCase();
  return !code || codes.includes(code);
}

export function isWithinWindow(row, now) {
  if (row?.is_active === false) return false;
  const from = toMs(row?.active_from);
  const to = toMs(row?.active_to);
  const at = toMs(now) || Date.now();
  if (Number.isFinite(from) && at < from) return false;
  if (Number.isFinite(to) && at > to) return false;
  return true;
}

/* ============================== visibility ============================== */

/** The maturity ceiling a profile may watch, in min_age years. */
export function profileMaturityLimit(profile, ratings) {
  const mine = (ratings ?? []).find((row) => row.id === profile?.maturity_rating_id);
  const age = Number(mine?.min_age);
  const limit = Number.isFinite(age) ? age : 18;
  return profile?.is_kids ? Math.min(limit, KIDS_MAX_MIN_AGE) : limit;
}

/** A licence window that covers the country and is running at that instant. */
export function hasWindowAt(windows, country, atMs) {
  const at = typeof atMs === "number" ? atMs : toMs(atMs);
  if (!Number.isFinite(at)) return false;
  return (windows ?? []).some((row) => {
    const start = toMs(row.start_at);
    const end = toMs(row.end_at);
    if (!Number.isFinite(start) || !Number.isFinite(end)) return false;
    if (at < start || at > end) return false;
    return targetsCountry(row.territories, country);
  });
}

/** A licence window that covers the country and is running right now. */
export function hasLiveWindow(windows, country, now = nowIso()) {
  return hasWindowAt(windows, country, toMs(now) || Date.now());
}

/**
 * publish_at in the future hides a title whatever its status (Prompt 5 §5):
 * a published title scheduled for later is not visible yet.
 */
export function isFuturePublish(title, now) {
  const at = toMs(title?.publish_at);
  if (!Number.isFinite(at)) return false;
  return at > (toMs(now) || Date.now());
}

/**
 * isTitleAvailable — published, licensed in this country, window running now.
 * `windows` are the LicenceWindow rows of this title.
 */
export function isTitleAvailable(title, windows, context = {}) {
  if (!title || title.deleted_at) return false;
  if (title.status !== "published") return false;
  if (isFuturePublish(title, context.now)) return false;
  if (!isAvailableInCountry(title.territory_mode, title.territories, context.country)) return false;
  return hasLiveWindow(windows, context.country, context.now);
}

/**
 * visibleToProfile — the whole subscriber rule.
 * context = { country, plan_tier, profile, ratings, now }
 * → { visible, reason, locked }
 */
export function visibleToProfile(title, windows, context = {}) {
  if (!title || title.deleted_at) return { visible: false, reason: "not_found", locked: false };
  if (title.status !== "published") {
    return { visible: false, reason: "not_published", locked: false };
  }
  if (isFuturePublish(title, context.now)) {
    return { visible: false, reason: "not_published", locked: false };
  }
  if (!isAvailableInCountry(title.territory_mode, title.territories, context.country)) {
    return { visible: false, reason: "not_available_in_country", locked: false };
  }
  if (!hasLiveWindow(windows, context.country, context.now)) {
    return { visible: false, reason: "not_available_in_country", locked: false };
  }

  const limit = profileMaturityLimit(context.profile, context.ratings);
  if (Number(title.maturity_min_age ?? 0) > limit) {
    return { visible: false, reason: "maturity", locked: false };
  }

  // Tier 0 means "no entitled subscription": every tiered title stays locked.
  const tier =
    context.plan_tier === undefined || context.plan_tier === null
      ? DEFAULT_PLAN_TIER
      : Number(context.plan_tier);
  return { visible: true, reason: "", locked: Number(title.min_plan_tier ?? 1) > tier };
}

/**
 * isTitleUpcoming — a title that is NOT playable yet but is promoted as a
 * "coming soon" item: scheduled, or published with a future publish_at, and it
 * would pass the country, licence, territory and maturity checks on that day.
 * context = { country, plan_tier, profile, ratings, now }
 */
export function isTitleUpcoming(title, windows, context = {}) {
  if (!title || title.deleted_at) return false;
  if (title.status !== "published" && title.status !== "scheduled") return false;
  if (!isFuturePublish(title, context.now)) return false;
  if (!isAvailableInCountry(title.territory_mode, title.territories, context.country)) return false;
  if (!hasWindowAt(windows, context.country, toMs(title.publish_at))) return false;
  const limit = profileMaturityLimit(context.profile, context.ratings);
  return Number(title.maturity_min_age ?? 0) <= limit;
}

/* ============================== cards ================================== */

/** ownerId → { poster, landscape, hero, mobile_hero, logo, thumbnail } urls. */
export function indexArtwork(rows) {
  const byOwner = new Map();
  for (const row of rows ?? []) {
    if (!byOwner.has(row.owner_id)) byOwner.set(row.owner_id, {});
    const slots = byOwner.get(row.owner_id);
    const current = slots[row.artwork_type];
    if (!current || (row.is_primary && !current.is_primary)) slots[row.artwork_type] = row;
  }
  const urls = new Map();
  for (const [ownerId, slots] of byOwner) {
    const entry = {};
    for (const slot of ARTWORK_FALLBACK_ORDER) entry[slot] = slots[slot]?.image_url ?? "";
    entry.primary =
      entry.poster || entry.landscape || entry.hero || entry.mobile_hero || entry.thumbnail || "";
    urls.set(ownerId, entry);
  }
  return urls;
}

export function localisedName(titleId, localizations, language, fallback) {
  const rows = localizations.filter((row) => row.title_id === titleId);
  const match =
    rows.find((row) => row.language_code === language) ??
    rows.find((row) => row.language_code === "en");
  return match?.name || fallback || "";
}

/**
 * The card shape every subscriber list returns.
 * title must carry { maturity_code, maturity_min_age } (decorated by the caller).
 */
export function buildCard(title, context = {}) {
  const art = context.artwork?.get(title.id) ?? {};
  const isNew =
    Number.isFinite(publishedAt(title)) &&
    Date.now() - publishedAt(title) <= NEW_WINDOW_DAYS * DAY_MS;
  const isUpcoming = Boolean(context.isUpcoming);
  return {
    title_id: title.id,
    slug: title.slug,
    type: title.type,
    name: context.name ?? title.original_title,
    year: Number(title.release_year) || null,
    maturity_code: title.maturity_code ?? "",
    poster_url: art.poster || art.landscape || "",
    landscape_url: art.landscape || art.hero || "",
    is_locked: Boolean(context.locked),
    badges: {
      is_new: Boolean(context.isNew ?? isNew) && title.status === "published",
      rank: Number(context.rank) || null,
    },
    // A coming-soon card is never playable: it carries its release date, the
    // copy the card shows and, when one exists, its trailer.
    ...(isUpcoming
      ? {
          is_upcoming: true,
          release_date: context.releaseDate ?? title.publish_at ?? null,
          synopsis: context.synopsis ?? "",
          genres: context.genres ?? [],
          trailer_url: context.trailerUrl ?? "",
        }
      : {}),
  };
}

/* ============================== rows =================================== */

function newestFirst(left, right) {
  return publishedAt(right) - publishedAt(left);
}

/** Which titles a row shows, before visibility trimming. */
export function rowTitleIds(row, data) {
  const { titles, titleGenres, collectionItems, rowItems, now } = data;
  const published = titles.filter((title) => title.status === "published");

  if (row.row_type === "curated") {
    return rowItems
      .filter((item) => item.row_id === row.id)
      .sort((left, right) => Number(left.sort_order) - Number(right.sort_order))
      .map((item) => item.title_id);
  }

  // Top 10 Today: the admin's curated order wins; otherwise yesterday's plays.
  if (row.row_type === "top10") {
    const curated = rowItems
      .filter((item) => item.row_id === row.id)
      .sort((left, right) => Number(left.sort_order) - Number(right.sort_order))
      .map((item) => item.title_id);
    if (curated.length) return curated;
    const automatic = topTitleIds(data.titleStats ?? [], { limit: 10, now: data.now });
    if (automatic.length) return automatic;
    return published.sort(newestFirst).map((title) => title.id);
  }

  if (row.row_type === "genre") {
    const ids = new Set(
      titleGenres.filter((link) => link.genre_id === row.source_ref_id).map((link) => link.title_id),
    );
    return published
      .filter((title) => ids.has(title.id))
      .sort(newestFirst)
      .map((title) => title.id);
  }

  if (row.row_type === "collection") {
    return collectionItems
      .filter((item) => item.collection_id === row.source_ref_id)
      .sort((left, right) => Number(left.sort_order) - Number(right.sort_order))
      .map((item) => item.title_id);
  }

  if (row.row_type === "new") {
    const at = toMs(now) || Date.now();
    return published
      .filter((title) => at - publishedAt(title) <= NEW_WINDOW_DAYS * DAY_MS)
      .sort(newestFirst)
      .map((title) => title.id);
  }

  if (row.row_type === "trending") {
    // Real viewing data: the titles with the most unique profiles over 7 days.
    const trending = trendingTitleIds(data.titleStats ?? [], { limit: 20, now: data.now });
    if (trending.length) return trending;
    return published.sort(newestFirst).map((title) => title.id);
  }

  // Upcoming titles, soonest release first.
  if (row.row_type === "coming_soon") {
    return (titles ?? [])
      .filter((title) => data.upcomingIds?.has(title.id))
      .sort((left, right) => toMs(left.publish_at) - toMs(right.publish_at))
      .map((title) => title.id);
  }

  // continue_watching, my_list and because_you_watched arrive in Prompt 7.
  return [];
}

/**
 * The rows a profile sees, empty rows already dropped.
 * data must carry: titles, titleGenres, collectionItems, rowItems, visibleIds,
 * cardFor(titleId, { rank }), now, country, isKids.
 */
export function buildRows(rows, data) {
  const resolved = [];

  for (const row of rows) {
    if (!targetsCountry(row.target_markets, data.country)) continue;
    if (!isWithinWindow(row, data.now)) continue;
    // Kids profiles see kids rows plus genre rows (already maturity-filtered).
    if (data.isKids && !row.is_kids_row && row.row_type !== "genre") continue;

    // Continue Watching, My List and Because you watched are supplied by the
    // caller from this profile's own rows (discoveryView assembles them).
    const personal = data.personalRows?.get(row.id);
    if (personal) {
      if (personal.length && personal[0]?.row_type) {
        // One configured row expanded into several (Because you watched).
        resolved.push(...personal);
      } else if (personal.length) {
        resolved.push({
          id: row.id,
          name: row.name,
          row_type: row.row_type,
          is_kids_row: Boolean(row.is_kids_row),
          items: personal,
        });
      }
      continue;
    }

    // A Shorts row carries no catalogue cards: the subscriber page fills it from
    // the clips feed, so the row is passed through with its own name.
    if (row.row_type === "shorts") {
      resolved.push({
        id: row.id,
        name: row.name,
        row_type: "shorts",
        is_kids_row: Boolean(row.is_kids_row),
        items: [],
      });
      continue;
    }

    const limit = Number(row.max_items) || 20;
    // A coming-soon row shows titles that are not playable yet; every other
    // row only shows titles the profile can watch.
    const pool = row.row_type === "coming_soon" ? (data.upcomingIds ?? new Set()) : data.visibleIds;
    const ids = rowTitleIds(row, data)
      .filter((id) => pool.has(id))
      .slice(0, row.row_type === "top10" ? Math.min(limit, 10) : limit);

    const items = ids
      .map((id, index) =>
        data.cardFor(id, row.row_type === "top10" ? { rank: index + 1 } : {}),
      )
      .filter(Boolean);

    if (!items.length) continue;
    resolved.push({
      id: row.id,
      name: row.name,
      row_type: row.row_type,
      is_kids_row: Boolean(row.is_kids_row),
      items,
    });
  }

  return resolved;
}

/**
 * Banners for one profile: active, market-targeted, plan-targeted, kids-safe.
 * `eligible(titleId)` answers whether the profile may see that title at all.
 */
export function buildBanners(rows, data) {
  const tier =
    data.plan_tier === undefined || data.plan_tier === null
      ? DEFAULT_PLAN_TIER
      : Number(data.plan_tier);
  return (rows ?? [])
    .filter((row) => targetsCountry(row.target_markets, data.country))
    .filter((row) => isWithinWindow(row, data.now))
    .filter((row) => !row.plan_tiers?.length || row.plan_tiers.map(Number).includes(tier))
    .filter((row) => data.eligible(row.title_id))
    .filter((row) => (data.isKids ? row.is_kids_only : true))
    .sort((left, right) => Number(left.sort_order) - Number(right.sort_order))
    .slice(0, MAX_BANNERS)
    .map((row) => data.bannerFor(row))
    .filter(Boolean);
}

/* ============================== title detail =========================== */

/** The seasons a series shows, newest numbering first, with visible episodes. */
export function assembleSeasons(seasons, episodes, visibleEpisode) {
  return [...seasons]
    .sort((left, right) => Number(left.season_number) - Number(right.season_number))
    .map((season) => ({
      id: season.id,
      season_number: Number(season.season_number) || 0,
      name: season.name || "",
      episodes: episodes
        .filter((episode) => episode.season_id === season.id)
        .sort((left, right) => Number(left.episode_number) - Number(right.episode_number))
        .filter(visibleEpisode)
        .map((episode) => ({
          id: episode.id,
          episode_number: Number(episode.episode_number) || 0,
          name: episode.name,
          synopsis: episode.synopsis ?? "",
          runtime_min: Number(episode.runtime_min) || null,
          thumbnail_url: episode.thumbnail_url || "",
        })),
    }))
    .filter((season) => season.episodes.length > 0);
}

/* ============================== repository ============================= */

export function createDiscoveryRepository(base44) {
  const db = base44.asServiceRole.entities;
  const titles = db.Title;
  const windows = db.LicenceWindow;
  const artworks = db.Artwork;
  const localizations = db.TitleLocalization;
  const titleGenres = db.TitleGenre;
  const titleTags = db.TitleTag;
  const credits = db.TitleCredit;
  const people = db.Person;
  const seasons = db.Season;
  const episodes = db.Episode;
  const ratings = db.MaturityRating;
  const genres = db.Genre;
  const homepageRows = db.HomepageRow;
  const homepageRowItems = db.HomepageRowItem;
  const banners = db.Banner;
  const collections = db.Collection;
  const collectionItems = db.CollectionItem;
  const settings = db.SystemSetting;
  const profiles = db.Profile;
  const accounts = db.Account;
  const videoAssets = db.VideoAsset;
  const auditLog = db.AuditLog;
  const playbackProgress = db.PlaybackProgress;
  const watchlist = db.WatchlistItem;

  const ids = (list) => [...new Set((list ?? []).filter(Boolean))];

  return {
    listTitles: (query = {}, limit = 500) => titles.filter(query, "-publish_at", limit),
    getTitle: (id) => titles.get(id).catch(() => null),
    async findTitleBySlug(slug) {
      const rows = await titles.filter({ slug }, "-created_date", 1);
      return rows[0] ?? null;
    },
    listLicenceWindowsByTitleIds(titleIds) {
      if (!titleIds.length) return Promise.resolve([]);
      return windows.filter({ title_id: { $in: titleIds } }, "start_at", 2000);
    },
    listArtworksByOwnerIds(ownerType, ownerIds) {
      if (!ownerIds.length) return Promise.resolve([]);
      return artworks.filter({ owner_type: ownerType, owner_id: { $in: ownerIds } }, "-created_date", 2000);
    },
    listLocalizationsByTitleIds(titleIds) {
      if (!titleIds.length) return Promise.resolve([]);
      return localizations.filter({ title_id: { $in: titleIds } }, "language_code", 2000);
    },
    listTitleGenresByTitleIds(titleIds) {
      if (!titleIds.length) return Promise.resolve([]);
      return titleGenres.filter({ title_id: { $in: titleIds } }, "-created_date", 2000);
    },
    listTitleGenresByGenre(genreId) {
      return titleGenres.filter({ genre_id: genreId }, "-created_date", 1000);
    },
    listTitleTagsByTitleIds(titleIds) {
      if (!titleIds.length) return Promise.resolve([]);
      return titleTags.filter({ title_id: { $in: titleIds } }, "-created_date", 2000);
    },
    listCreditsByTitleIds(titleIds) {
      if (!titleIds.length) return Promise.resolve([]);
      return credits.filter({ title_id: { $in: titleIds } }, "sort_order", 2000);
    },
    listPeopleByIds(personIds) {
      const unique = ids(personIds);
      if (!unique.length) return Promise.resolve([]);
      return people.filter({ id: { $in: unique } }, "name", 500);
    },
    listSeasonsByTitleIds(titleIds) {
      if (!titleIds.length) return Promise.resolve([]);
      return seasons.filter({ title_id: { $in: titleIds } }, "season_number", 500);
    },
    listEpisodesByTitleIds(titleIds) {
      if (!titleIds.length) return Promise.resolve([]);
      return episodes.filter({ title_id: { $in: titleIds } }, "episode_number", 2000);
    },
    listRatings: () => ratings.filter({}, "min_age", 50),
    listGenres: () => genres.filter({}, "sort_order", 200),
    listMoviesAndSeries: (type) => titles.filter({ type }, "-publish_at", 500),
    listVideoAssetsByOwnerIds(ownerIds) {
      if (!ownerIds.length) return Promise.resolve([]);
      return videoAssets.filter(
        { owner_type: "title", owner_id: { $in: ownerIds }, asset_role: "trailer" },
        "-created_date",
        500,
      );
    },

    /* homepage configuration */
    listRows: () => homepageRows.filter({}, "sort_order", 200),
    listTitleStats: (from, to) =>
      db.TitleDailyStat.filter({ stat_date: { $gte: from, $lte: to } }, "stat_date", 2000),
    listRowItems: () => homepageRowItems.filter({}, "sort_order", 2000),
    getRow: (id) => homepageRows.get(id).catch(() => null),
    createRow: (data) => homepageRows.create(data),
    updateRow: (id, patch) => homepageRows.update(id, patch),
    deleteRow: (id) => homepageRows.delete(id),
    async replaceRowItems(rowId, rows) {
      await homepageRowItems.deleteMany({ row_id: rowId });
      if (rows.length) await homepageRowItems.bulkCreate(rows);
    },
    listBanners: () => banners.filter({}, "sort_order", 200),
    getBanner: (id) => banners.get(id).catch(() => null),
    createBanner: (data) => banners.create(data),
    updateBanner: (id, patch) => banners.update(id, patch),
    deleteBanner: (id) => banners.delete(id),

    /* this profile's own engagement rows (Continue Watching, My List) */
    listProgressByProfile: (profileId) =>
      playbackProgress.filter({ profile_id: profileId }, "-last_watched_at", 500),
    listWatchlist: (profileId) => watchlist.filter({ profile_id: profileId }, "-created_date", 300),
    listTags: () => db.Tag.filter({}, "name", 300),

    /* collections */
    listCollections: () => collections.filter({}, "name", 200),
    listCollectionItems: () => collectionItems.filter({}, "sort_order", 2000),

    /* account + profile (ownership is verified by the caller) */
    getSetting(key) {
      return settings.filter({ key }, "-created_date", 1).then((rows) => rows[0] ?? null);
    },
    /** The entitled subscription's plan tier, 0 when there is none. */
    async getPlanTierForAccount(accountId) {
      const rows = await db.Subscription.filter({ account_id: accountId }, "-created_date", 10);
      const sub = rows.find((row) =>
        ["trialing", "active", "past_due", "grace"].includes(row.status),
      );
      if (!sub) return 0;
      const price = await db.PlanPrice.get(sub.plan_price_id).catch(() => null);
      const plan = price ? await db.Plan.get(price.plan_id).catch(() => null) : null;
      return Number(plan?.tier_rank) || 0;
    },
    getProfile: (id) => profiles.get(id).catch(() => null),
    getAccount: (id) => accounts.get(id).catch(() => null),
    createAudit: (row) => auditLog.create(row),
  };
}

export default createDiscoveryRepository;