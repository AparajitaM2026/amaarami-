import { prisma } from "./prisma.js";
import { adminStore } from "./adminStore.js";
import { whole } from "./handlers.js";
import { pickLoc } from "./localize.js";
import { titleFilter } from "./maturity.js";
import { metaOf } from "./storeMeta.js";
import { TITLE_MEDIA_EXTRAS } from "./titleData.js";
import { trailerBars } from "./trailerBars.js";
import { rankViews, viewDays } from "./viewStats.js";

/** The home page: hero banners, "continue watching" and the rows staff arranged. */
export const ROW_TYPES = ["curated", "top10", "genre", "new", "trending"];
export const ROW_LIMIT = 20;
const TRENDING_DAYS = 14;

const isOn = ({ active_from, active_to }, now = Date.now()) =>
  (!active_from || new Date(active_from).getTime() <= now) && (!active_to || new Date(active_to).getTime() >= now);

// Rows made before the types existed ("poster", "carousel") are hand-picked lists.
export const rowTypeOf = (row) => (ROW_TYPES.includes(row.row_type) ? row.row_type : "curated");

/** The titles a home row shows, in order. `titles` are the published ones, newest first. */
function rowTitles(row, titles) {
  const meta = metaOf("row_meta", row.id);
  if (!isOn(meta)) return [];
  const limit = whole(meta.max_items) || ROW_LIMIT;
  const byId = new Map(titles.map((title) => [title.id, title]));
  switch (rowTypeOf(row)) {
    case "genre":
      return titles.filter((title) => title.genres.some((link) => link.genre_id === meta.source_ref_id)).slice(0, limit);
    case "new":
      return titles.slice(0, limit);
    case "trending": {
      const ranked = rankViews(viewDays(TRENDING_DAYS), "titles").map((view) => byId.get(view.id)).filter(Boolean);
      // In quiet weeks the newest films fill the row up.
      return [...new Set([...ranked, ...titles])].slice(0, limit);
    }
    case "top10":
      return row.items.map((item) => byId.get(item.title_id)).filter(Boolean).slice(0, 10);
    default:
      return row.items.map((item) => byId.get(item.title_id)).filter(Boolean).slice(0, limit);
  }
}

/** The hero banners staff set up that show now, in order. None = the automatic hero. */
const activeBanners = () => adminStore.get("banners").filter((row) => row.is_active !== false && isOn(row));

// The hero until staff add banners of their own.
const DEFAULT_HERO = ["shesh-chithi", "ek-guccho-golap", "joggota", "golpota-emoni-bhalo", "circuit-house-rahasya"];
const HERO_COUNT = 5;

function defaultHero(titles) {
  const picked = DEFAULT_HERO.map((slug) => titles.find((title) => title.slug === slug)).filter(Boolean);
  return [...new Set([...picked, ...titles])].slice(0, HERO_COUNT);
}

async function continueWatching(profileId, lang) {
  if (!profileId) return [];
  const rows = await prisma.playbackProgress.findMany({
    where: { profile_id: profileId, completed: false, position_sec: { gt: 10 }, title: { status: "published" } },
    include: { title: { include: { localizations: true } }, episode: { include: { season_ref: true } } },
    orderBy: { updated_at: "desc" },
    take: 10,
  });
  return rows.map(({ title, episode, position_sec, duration_sec }) => {
    const duration = duration_sec || ((episode || title).runtime_min || 120) * 60;
    return {
      title_id: title.id,
      name: pickLoc(title.localizations, lang)?.title || title.original_title,
      slug: title.slug,
      landscape_url: title.hero_artwork_url || title.poster_artwork_url,
      poster_url: title.poster_artwork_url,
      percent_watched: Math.min(100, Math.round((position_sec / duration) * 100)),
      position_sec,
      time_left_min: Math.max(1, Math.round((duration - position_sec) / 60)),
      episode_label: episode ? `S${episode.season_ref.season_number} E${episode.episode_number}` : "",
    };
  });
}

export async function homeFeed({ profile_id, lang } = {}) {
  const [published, allowed, rows, continued] = await Promise.all([
    prisma.title.findMany({
      where: { status: "published" },
      include: { localizations: true, genres: true },
      orderBy: { created_at: "desc" },
    }),
    titleFilter(profile_id),
    prisma.homepageRow.findMany({
      where: { is_active: true },
      orderBy: { sort_order: "asc" },
      include: { items: { orderBy: { sort_order: "asc" } } },
    }),
    continueWatching(profile_id, lang),
  ]);
  const titles = published.filter(allowed);
  const trailers = await prisma.videoAsset.findMany({
    where: { id: { in: titles.map((title) => title.trailer_asset_id).filter(Boolean) } },
    select: { id: true, playback_url: true },
  });
  const trailerUrls = new Map(trailers.map((row) => [row.id, row.playback_url]));
  const extrasOf = (title) => TITLE_MEDIA_EXTRAS[title.id] || {};
  const trailerOf = (title) => trailerUrls.get(title.trailer_asset_id) || extrasOf(title).trailer_url || "";

  const card = (title) => ({
    title_id: title.id,
    name: pickLoc(title.localizations, lang)?.title || title.original_title,
    slug: title.slug,
    year: title.release_year,
    maturity_code: title.maturity_rating_id || "",
    poster_url: title.poster_artwork_url || "",
    backdrop_url: title.hero_artwork_url || title.poster_artwork_url || "",
    trailer_url: trailerOf(title),
    logo_url: extrasOf(title).logo_url || "",
    is_locked: false,
    badges: { is_new: true },
  });

  const hero = (title, banner = {}) => {
    const loc = pickLoc(title.localizations, lang);
    const name = loc?.title || title.original_title;
    const image_url = banner.image_url || title.hero_artwork_url || title.poster_artwork_url;
    const video_url = trailerOf(title);
    const logo_url = extrasOf(title).logo_url || "";
    return {
      id: `banner_${banner.id || title.id}`,
      title_id: title.id,
      slug: title.slug,
      title: name,
      headline: banner.headline || name,
      subheadline: banner.subheadline || loc?.synopsis_short || "Watch free on AmaarAmi",
      synopsis: loc?.synopsis_short,
      maturity_code: title.maturity_rating_id || "",
      image_url,
      imageUrl: image_url,
      mobile_image_url: banner.mobile_image_url || title.poster_artwork_url,
      video_url,
      videoUrl: video_url,
      video_bars: trailerBars(video_url),
      logo_url,
      logoUrl: logo_url,
    };
  };

  const byId = new Map(titles.map((title) => [title.id, title]));
  const staffBanners = activeBanners().filter((banner) => byId.has(banner.title_id));
  const banners = staffBanners.length
    ? staffBanners.map((banner) => hero(byId.get(banner.title_id), banner))
    : defaultHero(titles).map((title) => hero(title));

  return {
    banners,
    rows: [
      { id: "row_continue_watching", name: "Continue Watching", row_type: "continue_watching", items: continued.filter((row) => byId.has(row.title_id)) },
      ...rows.map((row) => ({
        id: row.id,
        name: row.title,
        row_type: rowTypeOf(row) === "top10" ? "top10" : "poster",
        items: rowTitles(row, titles).map(card),
      })),
    ].filter((row) => row.items.length),
    is_empty: titles.length === 0,
  };
}
