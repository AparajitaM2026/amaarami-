/**
 * Shorts query layer — turns rows into the feed the subscriber pages render.
 *
 * One place builds a viewer's context and the visible clip set, so the feed,
 * the deep link and the ranking can never disagree.
 */
import { forbidden, notFound, unauthenticated, validation } from "./accounts.ts";
import { windowCoversCountry, windowIsActive } from "./rightsRules.ts";
import {
  SHORT_COMPLETED_SUPPRESS_DAYS,
  SHORT_CTA_LABELS,
  SHORT_NEW_DAYS,
  SHORTS_PAGE_SIZE,
  SHORT_VISITOR_MAX_MIN_AGE,
  maturityLimitFor,
  rankShorts,
  seriesKey,
  shortAvailability,
  shortForClient,
  shortRatingAge,
  signShortMediaUrl,
} from "./shorts.ts";

const DAY = 86400000;

function toMs(value) {
  if (!value) return NaN;
  const text = String(value);
  return Date.parse(/(z|[+-]\d\d:?\d\d)$/i.test(text) ? text : `${text}Z`);
}

/** Who is watching: a profile on their own account, or a visitor. */
export async function resolveViewer(repo, user, input = {}) {
  const country = String(input?.dev_country ?? "").trim().toUpperCase();
  if (!user?.id) {
    const setting = await repo.getSetting("shorts.visitor_max_min_age");
    const limit = Number(setting?.value);
    return {
      signed_in: false,
      profile: null,
      account: null,
      plan_tier: 0,
      is_kids: false,
      country,
      maturity_limit: Number.isFinite(limit) && limit > 0 ? limit : SHORT_VISITOR_MAX_MIN_AGE,
      ratings: await repo.listRatings(),
    };
  }

  const profileId = String(input?.profile_id ?? "");
  const ratings = await repo.listRatings();
  if (!profileId) {
    return {
      signed_in: true,
      profile: null,
      account: null,
      plan_tier: 0,
      is_kids: false,
      country,
      maturity_limit: 18,
      ratings,
    };
  }

  const profile = await repo.getProfile(profileId);
  if (!profile || profile.deleted_at) throw notFound("That profile no longer exists.");
  const account = await repo.getAccount(profile.account_id);
  if (!account || account.owner_user_id !== user.id) {
    throw forbidden("That profile is not on your account.");
  }

  return {
    signed_in: true,
    profile,
    account,
    plan_tier: await repo.planTierForAccount(account.id),
    is_kids: Boolean(profile.is_kids),
    country: country || String(account.country ?? "").toUpperCase(),
    maturity_limit: maturityLimitFor({ profile, ratings, signedIn: true }),
    ratings,
  };
}

function englishName(titleId, localizations, fallback) {
  const rows = (localizations ?? []).filter((row) => row.title_id === titleId);
  const match = rows.find((row) => row.language_code === "en");
  return match?.name || fallback || "";
}

/**
 * collectVisibleShorts(repo, viewer, { nowMs, exclude })
 * → [{ short, item, genre_ids, views_7, completion_rate, completed_recently }]
 *
 * Never returns a clip the viewer may not see.
 */
export async function collectVisibleShorts(repo, viewer, { nowMs = Date.now(), exclude = [] } = {}) {
  const now = new Date(nowMs).toISOString();
  const rows = await repo.listShorts({ status: "published" }, { sort: "-publish_at", limit: 300 });
  const publishable = rows.filter((row) => {
    const at = toMs(row.publish_at);
    return !Number.isFinite(at) || at <= nowMs;
  });
  if (!publishable.length) return [];

  const titleIds = [...new Set(publishable.map((row) => row.linked_title_id).filter(Boolean))];
  const [titles, windows, localizations, genreLinks, subtitleRows] = await Promise.all([
    repo.listTitlesByIds(titleIds),
    repo.listLicenceWindowsByTitleIds(titleIds),
    repo.listLocalizationsByTitleIds(titleIds),
    repo.listGenresByTitleIds(titleIds),
    repo.listSubtitlesByShortIds(publishable.map((row) => row.id)),
  ]);
  const titleById = new Map(titles.map((row) => [row.id, row]));
  const windowsByTitle = new Map();
  for (const row of windows) {
    if (!windowsByTitle.has(row.title_id)) windowsByTitle.set(row.title_id, []);
    windowsByTitle.get(row.title_id).push(row);
  }
  const genresByTitle = new Map();
  for (const row of genreLinks) {
    if (!genresByTitle.has(row.title_id)) genresByTitle.set(row.title_id, []);
    genresByTitle.get(row.title_id).push(row.genre_id);
  }
  const subtitlesByShort = new Map();
  for (const row of subtitleRows) {
    if (!subtitlesByShort.has(row.short_id)) subtitlesByShort.set(row.short_id, []);
    subtitlesByShort.get(row.short_id).push(row);
  }

  // Seven days of stats feed the "popular" part of the ranking.
  const statFrom = new Date(nowMs - 7 * DAY).toISOString().slice(0, 10);
  const recentStats = await repo.listStatsSince(statFrom, 2000);
  const statByShort = new Map();
  for (const row of recentStats) {
    const entry = statByShort.get(row.short_id) ?? { views: 0, completions: 0, impressions: 0 };
    entry.views += Number(row.views ?? 0);
    entry.completions += Math.round((Number(row.completion_rate ?? 0) / 100) * Number(row.views ?? 0));
    entry.impressions += Number(row.impressions ?? 0);
    statByShort.set(row.short_id, entry);
  }

  const completedRecently = new Set();
  if (viewer.profile?.id) {
    const since = new Date(nowMs - SHORT_COMPLETED_SUPPRESS_DAYS * DAY).toISOString();
    const rows = await repo.listEvents(
      { profile_id: viewer.profile.id, event: "complete", created_date: { $gte: since } },
      { limit: 300 },
    );
    for (const row of rows) completedRecently.add(row.short_id);
  }

  const skipped = new Set(exclude);
  const items = [];
  for (const short of publishable) {
    if (skipped.has(short.id)) continue;
    const title = titleById.get(short.linked_title_id);
    const availability = shortAvailability(short, {
      title,
      windows: windowsByTitle.get(short.linked_title_id) ?? [],
      country: viewer.country,
      plan_tier: viewer.plan_tier,
      now,
      signed_in: viewer.signed_in,
    });
    if (!availability) continue;

    const ratingAge = shortRatingAge(short, viewer.ratings);
    if (ratingAge > Number(viewer.maturity_limit ?? 18)) continue;
    if (viewer.is_kids && ratingAge > 7) continue;

    const stat = statByShort.get(short.id) ?? { views: 0, completions: 0, impressions: 0 };
    const isOriginal = short.short_type === "original";
    items.push({
      short,
      availability,
      title,
      name: isOriginal
        ? short.series_name || short.title || ""
        : englishName(short.linked_title_id, localizations, title?.original_title),
      subtitles: subtitlesByShort.get(short.id) ?? [],
      genre_ids: isOriginal
        ? short.genre_ids ?? []
        : genresByTitle.get(short.linked_title_id) ?? [],
      views_7: stat.views,
      completion_rate: stat.views ? (stat.completions / stat.views) * 100 : 0,
      completed_recently: completedRecently.has(short.id),
    });
  }
  return items;
}

/** Genre ids this profile watched most in the last 30 days. */
export async function affinityGenres(repo, viewer, nowMs = Date.now()) {
  if (!viewer.profile?.id) return [];
  const since = nowMs - 30 * DAY;
  const rows = (await repo.listProgressByProfile(viewer.profile.id)).filter((row) => {
    const at = toMs(row.last_watched_at);
    return Number.isFinite(at) && at >= since;
  });
  if (!rows.length) return [];
  const links = await repo.listGenresByTitleIds(rows.map((row) => row.title_id));
  const counts = new Map();
  for (const link of links) counts.set(link.genre_id, (counts.get(link.genre_id) ?? 0) + 1);
  return [...counts.entries()].sort((left, right) => right[1] - left[1]).slice(0, 3).map(([id]) => id);
}

/**
 * The call to action an original shows — or null when its target is not visible
 * to this viewer, so a broken button is never rendered.
 */
export async function visibleCta(repo, short, viewer, now) {
  const type = String(short?.cta_type ?? "none");
  if (!["title", "collection", "live_channel", "plans"].includes(type)) return null;
  const label = String(short?.cta_label ?? "").trim() || SHORT_CTA_LABELS[type] || "";
  const at = toMs(String(now ?? "")) || Date.now();

  // Plans is for visitors and signed-in viewers with no active subscription.
  if (type === "plans") {
    return Number(viewer?.plan_tier ?? 0) > 0 ? null : { type, label, target_id: "", slug: "" };
  }

  const targetId = String(short?.cta_target_id ?? "");
  if (!targetId) return null;

  if (type === "title") {
    const title = await repo.getTitle(targetId);
    if (!title || title.deleted_at || title.status !== "published") return null;
    const unpublishAt = toMs(title.unpublish_at);
    if (Number.isFinite(unpublishAt) && unpublishAt <= at) return null;
    const windows = await repo.listLicenceWindows(targetId);
    const covered = (windows ?? []).some(
      (row) => windowIsActive(row, at) && windowCoversCountry(row, viewer?.country),
    );
    if (!covered) return null;
    return { type, label, target_id: targetId, slug: title.slug ?? "" };
  }

  if (type === "collection") {
    const row = await repo.getCollection(targetId);
    if (!row || row.status !== "published") return null;
    return { type, label, target_id: targetId, slug: row.slug ?? "" };
  }

  const channel = await repo.getLiveChannel(targetId);
  if (!channel || channel.status !== "active") return null;
  return { type, label, target_id: targetId, slug: channel.slug ?? "" };
}

function decodeCursor(cursor) {
  const raw = String(cursor ?? "").trim();
  if (!raw) return 0;
  let decoded = "";
  try {
    decoded = atob(raw);
  } catch {
    return 0;
  }
  const value = Number(decoded);
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

function encodeCursor(offset) {
  return btoa(String(offset));
}

/** A series page: episode order first, then the earliest published. */
function byEpisode(entries, exclude = []) {
  const skipped = new Set(exclude);
  return [...entries]
    .filter((entry) => !skipped.has(entry.short.id))
    .sort(
      (left, right) =>
        (Number(left.short.episode_number ?? 0) || 0) - (Number(right.short.episode_number ?? 0) || 0) ||
        (toMs(left.short.publish_at) || 0) - (toMs(right.short.publish_at) || 0) ||
        String(left.short.id).localeCompare(String(right.short.id)),
    )
    .map((entry) => ({ id: entry.short.id }));
}

/**
 * buildFeed — ranking, pagination and the client shape, signed URLs included.
 */
export async function buildFeed(repo, viewer, input = {}, { nowMs = Date.now(), secret = "" } = {}) {
  const [visibleAll, affinity] = await Promise.all([
    collectVisibleShorts(repo, viewer),
    affinityGenres(repo, viewer, nowMs),
  ]);
  // "More from <series>" asks for one series, in episode order, unranked.
  const series = String(input?.series ?? "").trim().slice(0, 80);
  const visible = series
    ? visibleAll.filter(
        (entry) =>
          entry.short.short_type === "original" &&
          seriesKey(entry.short.series_name) === seriesKey(series),
      )
    : visibleAll;
  const exclude = (Array.isArray(input?.viewed_ids) ? input.viewed_ids : []).map(String).slice(0, 200);
  const ranked = series
    ? byEpisode(visible, exclude)
    : rankShorts(
        visible.map((entry) => ({
          id: entry.short.id,
          is_featured: entry.short.is_featured === true,
          featured_rank: entry.short.featured_rank ?? 0,
          published_at: entry.short.publish_at ?? entry.short.created_date ?? "",
          genre_ids: entry.genre_ids,
          views_7: entry.views_7,
          completion_rate: entry.completion_rate,
          completed_recently: entry.completed_recently,
        })),
        {
          affinityGenres: affinity,
          isVisitor: !viewer.signed_in,
          nowMs,
          // Excluded ids are only the ones already watched in this session.
          exclude,
        },
      );

  const byId = new Map(visible.map((entry) => [entry.short.id, entry]));
  const size = Math.min(20, Math.max(1, Number(input?.page_size) || SHORTS_PAGE_SIZE));
  const offset = decodeCursor(input?.cursor);
  const page = ranked.slice(offset, offset + size);
  const hasMore = offset + page.length < ranked.length;

  const pageShorts = page.map((row) => byId.get(row.id)?.short).filter(Boolean);
  const shortIds = pageShorts.map((row) => row.id);
  const [likeCounts, myLikes] = await Promise.all([
    repo.countLikesByShortIds(shortIds),
    viewer.profile?.id ? repo.listLikesByProfile(viewer.profile.id) : Promise.resolve([]),
  ]);
  const myLiked = new Set((myLikes ?? []).filter((row) => shortIds.includes(row.short_id)).map((row) => row.short_id));

  const nowIso = new Date(nowMs).toISOString();
  const items = [];
  for (const short of pageShorts) {
    const entry = byId.get(short.id);
    const isOriginal = short.short_type === "original";
    const asset = short.video_asset_id ? await repo.getVideoAsset(short.video_asset_id) : null;
    const rawUrl = short.video_file || asset?.playback_ref || "";
    const media = rawUrl ? await signShortMediaUrl(rawUrl, { secret }) : null;
    const cta = isOriginal ? await visibleCta(repo, short, viewer, nowIso) : null;
    // My List belongs to the title the Short points at — its own, or the CTA's.
    const listTargetId = short.linked_title_id || (cta?.type === "title" ? cta.target_id : "");
    const inList = viewer.profile?.id && listTargetId
      ? Boolean(await repo.findWatchlistItem(viewer.profile.id, listTargetId))
      : false;
    items.push(
      shortForClient({
        short,
        media,
        subtitles: entry.subtitles,
        liked: myLiked.has(short.id),
        like_count: likeCounts.get(short.id) ?? Number(short.likes ?? 0),
        in_my_list: inList,
        is_kids: viewer.is_kids,
        cta,
        maturity_code:
          (viewer.ratings ?? []).find((row) => row.id === short.maturity_rating_id)?.code ?? "",
        linked: isOriginal ? null : {
          title_id: short.linked_title_id,
          episode_id: short.linked_episode_id ?? "",
          slug: entry.title?.slug ?? "",
          name: entry.name,
          year: Number(entry.title?.release_year) || null,
          type: entry.title?.type ?? "movie",
          maturity_code:
            (viewer.ratings ?? []).find((row) => row.id === short.maturity_rating_id)?.code ?? "",
          availability: entry.availability.availability,
          release_date: entry.availability.release_date,
          start_offset_sec: Number(short.start_offset_sec ?? 0),
          is_locked: ["needs_subscription", "needs_upgrade"].includes(entry.availability.availability),
        },
      }),
    );
  }

  return {
    items,
    next_cursor: hasMore ? encodeCursor(offset + page.length) : "",
    has_more: hasMore,
    total: ranked.length,
    series: series || "",
    signed_in: viewer.signed_in,
    is_kids: viewer.is_kids,
  };
}

/** One clip, same rules — for a shared /shorts/:id link. */
export async function buildShort(repo, viewer, id, { nowMs = Date.now(), secret = "" } = {}) {
  const shortId = String(id ?? "").trim();
  if (!shortId) throw validation("Which clip?");
  const short = await repo.getShort(shortId);
  if (!short || short.status !== "published") throw notFound("NOT_AVAILABLE");

  const visible = await collectVisibleShorts(repo, viewer, { nowMs });
  const entry = visible.find((row) => row.short.id === short.id);
  if (!entry) throw notFound("NOT_AVAILABLE");

  const asset = short.video_asset_id ? await repo.getVideoAsset(short.video_asset_id) : null;
  const rawUrl = short.video_file || asset?.playback_ref || "";
  const media = rawUrl ? await signShortMediaUrl(rawUrl, { secret }) : null;
  const isOriginal = short.short_type === "original";
  const cta = isOriginal ? await visibleCta(repo, short, viewer, new Date(nowMs).toISOString()) : null;
  const listTargetId = short.linked_title_id || (cta?.type === "title" ? cta.target_id : "");
  const [likeCount, myLike, inList] = await Promise.all([
    repo.countLikesByShortIds([short.id]),
    viewer.profile?.id ? repo.findLike(short.id, viewer.profile.id) : Promise.resolve(null),
    viewer.profile?.id && listTargetId
      ? repo.findWatchlistItem(viewer.profile.id, listTargetId)
      : Promise.resolve(null),
  ]);

  return shortForClient({
    short,
    media,
    subtitles: entry.subtitles,
    liked: Boolean(myLike),
    like_count: likeCount.get(short.id) ?? Number(short.likes ?? 0),
    in_my_list: Boolean(inList),
    is_kids: viewer.is_kids,
    cta,
    maturity_code:
      (viewer.ratings ?? []).find((row) => row.id === short.maturity_rating_id)?.code ?? "",
    linked: isOriginal ? null : {
      title_id: short.linked_title_id,
      episode_id: short.linked_episode_id ?? "",
      slug: entry.title?.slug ?? "",
      name: entry.name,
      year: Number(entry.title?.release_year) || null,
      type: entry.title?.type ?? "movie",
      maturity_code:
        (viewer.ratings ?? []).find((row) => row.id === short.maturity_rating_id)?.code ?? "",
      availability: entry.availability.availability,
      release_date: entry.availability.release_date,
      start_offset_sec: Number(short.start_offset_sec ?? 0),
      is_locked: ["needs_subscription", "needs_upgrade"].includes(entry.availability.availability),
    },
  });
}

export function requireProfile(viewer) {
  if (!viewer.signed_in) throw unauthenticated();
  if (!viewer.profile) throw forbidden("Choose a profile first.");
  return viewer.profile;
}

export const SHORTS_NEW_DAYS_EXPORT = SHORT_NEW_DAYS;