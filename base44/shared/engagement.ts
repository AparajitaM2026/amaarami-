/**
 * Engagement — portable.
 *
 * Continue Watching, viewing history, My List, thumbs ratings, recommendations,
 * reminders and notifications. Every rule is a pure function over the
 * repository's rows, so the Node.js API reuses this file untouched.
 */
import { forbidden, notFound, validation } from "./accounts.ts";
import { isTitleUpcoming, visibleToProfile } from "./discovery.ts";
import { toMs, num, windowCoversCountry } from "./playback.ts";

/* ============================== LOGIC (portable) ========================= */

export const CONTINUE_WATCHING_LIMIT = 20;
export const BECAUSE_ROWS_LIMIT = 2;
export const BECAUSE_ITEMS_LIMIT = 12;
export const HISTORY_LIMIT = 100;
export const NOTIFICATION_LIMIT = 30;

/** The caller's profile and its account, ownership checked. */
export async function resolveOwnedProfile(repo, user, profileId) {
  const id = String(profileId ?? "").trim();
  if (!user?.id) throw forbidden("Sign in to continue.");
  if (!id) throw validation("Choose a profile first.");
  const profile = await repo.getProfile(id);
  if (!profile || profile.deleted_at) throw notFound("That profile no longer exists.");
  const account = await repo.getAccount(profile.account_id);
  if (!account || account.owner_user_id !== user.id) {
    throw forbidden("That profile is not on your account.");
  }
  return { profile, account };
}

/** The profile's context plus the assumed plan tier, for one engagement call. */
export async function engagementContext(repo, user, input) {
  const { profile, account } = await resolveOwnedProfile(repo, user, input?.profile_id);
  const tierSetting = await repo.getSetting("catalogue.assumed_plan_tier");
  const now = new Date().toISOString();
  return profileContext(profile, account, input?.dev_country, num(tierSetting?.value, 3), now);
}

export function profileContext(profile, account, country, planTier, now) {
  return {
    profile,
    account,
    country: String(country || account.country || "").toUpperCase(),
    plan_tier: planTier,
    now,
    language: profile?.ui_language || "en",
  };
}

/** title_id → { title, visible, locked, upcoming, poster_url, landscape_url }. */
export async function loadTitleStates(repo, { profile, country, plan_tier, now, titleIds }) {
  const ids = [...new Set((titleIds ?? []).filter(Boolean))];
  if (!ids.length) return new Map();

  const [titles, windows, ratings, artwork] = await Promise.all([
    repo.listTitlesByIds(ids),
    repo.listLicenceWindowsByTitleIds(ids),
    repo.listRatings(),
    repo.listArtworks("title", ids),
  ]);

  const artById = new Map();
  for (const row of artwork ?? []) {
    const entry = artById.get(row.owner_id) ?? {};
    if (row.artwork_type === "poster" && !entry.poster) entry.poster = row.image_url;
    if (row.artwork_type === "landscape" && !entry.landscape) entry.landscape = row.image_url;
    if (row.artwork_type === "hero" && !entry.hero) entry.hero = row.image_url;
    artById.set(row.owner_id, entry);
  }
  const windowsByTitle = new Map();
  for (const row of windows ?? []) {
    const list = windowsByTitle.get(row.title_id) ?? [];
    list.push(row);
    windowsByTitle.set(row.title_id, list);
  }
  const ratingById = new Map((ratings ?? []).map((row) => [row.id, row]));

  const states = new Map();
  for (const row of titles ?? []) {
    const rating = ratingById.get(row.maturity_rating_id);
    const title = { ...row, maturity_min_age: num(rating?.min_age, 18) };
    const list = windowsByTitle.get(row.id) ?? [];
    const context = { country, plan_tier, profile, ratings, now };
    const verdict = visibleToProfile(title, list, context);
    const upcoming = isTitleUpcoming(title, list, context);
    const art = artById.get(row.id) ?? {};
    states.set(row.id, {
      title,
      visible: verdict.visible || upcoming,
      locked: verdict.locked,
      upcoming,
      poster_url: art.poster || art.landscape || "",
      landscape_url: art.landscape || art.hero || art.poster || "",
    });
  }
  return states;
}

/** Season/episode numbering for series progress labels. */
export async function loadEpisodeLabels(repo, episodes) {
  const titleIds = [...new Set((episodes ?? []).map((row) => row.title_id).filter(Boolean))];
  const seasons = await repo.listSeasonsByTitleIds(titleIds);
  const seasonById = new Map((seasons ?? []).map((row) => [row.id, row]));
  return {
    labelFor(episode) {
      if (!episode) return "";
      const season = seasonById.get(episode.season_id);
      const seasonNumber = num(season?.season_number, 1);
      const episodeNumber = num(episode.episode_number, 1);
      return `S${seasonNumber}:E${episodeNumber}`;
    },
    seasonById,
    episodes,
  };
}

/** Episodes of these titles that a profile may play, ordered. */
export async function loadPlayableEpisodes(repo, titleIds, now) {
  const episodes = await repo.listEpisodesByTitleIds(titleIds);
  const at = toMs(now) || Date.now();
  return (episodes ?? [])
    .filter((row) => {
      if (row.status !== "published") return false;
      const release = toMs(row.release_at);
      return !Number.isFinite(release) || release <= at;
    })
    .sort((left, right) => num(left.episode_number) - num(right.episode_number));
}

/**
 * Continue Watching: the latest progress per title, incomplete and not hidden.
 * A series whose latest episode is finished offers its next episode at 0 s.
 */
export function assembleContinueWatching(rows, { states, episodes, labels, limit = CONTINUE_WATCHING_LIMIT }) {
  const ordered = [...(rows ?? [])]
    .filter((row) => !row.is_hidden_from_history)
    .sort((left, right) => (toMs(right.last_watched_at) || 0) - (toMs(left.last_watched_at) || 0));

  const seen = new Set();
  const items = [];

  for (const row of ordered) {
    if (seen.has(row.title_id)) continue;
    seen.add(row.title_id);

    const state = states.get(row.title_id);
    if (!state || !state.visible || state.upcoming) continue;

    const titleEpisodes = (episodes ?? []).filter((episode) => episode.title_id === row.title_id);
    const current = row.episode_id
      ? titleEpisodes.find((episode) => episode.id === row.episode_id)
      : null;

    let episode = current;
    let position = num(row.position_sec);
    let percent = num(row.percent_watched);
    let isNextUp = false;

    if (row.is_completed) {
      if (state.title.type !== "series") continue;
      const index = current ? titleEpisodes.findIndex((item) => item.id === current.id) : -1;
      const next = index >= 0 ? titleEpisodes[index + 1] : null;
      if (!next) continue;
      episode = next;
      position = 0;
      percent = 0;
      isNextUp = true;
    }

    const duration = num(row.duration_sec) || num(episode?.runtime_min, 0) * 60;
    items.push({
      title_id: row.title_id,
      slug: state.title.slug,
      name: state.title.original_title,
      type: state.title.type,
      year: num(state.title.release_year) || null,
      maturity_code: state.title.maturity_code ?? "",
      poster_url: state.poster_url,
      landscape_url: state.landscape_url,
      is_locked: state.locked,
      episode_id: isNextUp ? episode?.id ?? "" : row.episode_id ?? "",
      episode_label: episode ? labels.labelFor(episode) : "",
      episode_name: episode?.name ?? "",
      position_sec: Math.round(position),
      duration_sec: Math.round(duration),
      percent_watched: percent,
      time_left_min: duration > 0 ? Math.max(1, Math.round((duration - position) / 60)) : null,
      is_next_up: isNextUp,
      last_watched_at: row.last_watched_at ?? "",
    });
    if (items.length >= limit) break;
  }

  return items;
}

/** Which titles a profile has watched, most engaged first. */
export function watchedTitleOrder(rows) {
  const best = new Map();
  for (const row of rows ?? []) {
    const current = best.get(row.title_id);
    const score = row.is_completed ? 1000 : num(row.percent_watched);
    if (!current || score > current.score) best.set(row.title_id, { row, score });
  }
  return [...best.values()].sort((left, right) => right.score - left.score).map((entry) => entry.row);
}

/**
 * "Because you watched" — rule based.
 * TODO: replace with the RecommendationProvider service later.
 */
export async function buildBecauseYouWatched(repo, { profile, country, plan_tier, now, progressRows }) {
  const sources = watchedTitleOrder(progressRows).slice(0, BECAUSE_ROWS_LIMIT);
  if (!sources.length) return [];

  const sourceIds = sources.map((row) => row.title_id);
  const states = await loadTitleStates(repo, {
    profile,
    country,
    plan_tier,
    now,
    titleIds: [...new Set((progressRows ?? []).map((row) => row.title_id))],
  });

  const [sourceGenres, sourceTags, tagRows] = await Promise.all([
    repo.listTitleGenresByTitleIds(sourceIds),
    repo.listTitleTagsByTitleIds(sourceIds),
    repo.listTags(),
  ]);
  const moodIds = new Set((tagRows ?? []).filter((row) => row.tag_type === "mood").map((row) => row.id));

  const rows = [];
  for (const source of sources) {
    const state = states.get(source.title_id);
    if (!state) continue;

    const primaryLink =
      (sourceGenres ?? []).find((row) => row.title_id === source.title_id && row.is_primary) ??
      (sourceGenres ?? []).find((row) => row.title_id === source.title_id);
    const moodLinks = (sourceTags ?? []).filter(
      (row) => row.title_id === source.title_id && moodIds.has(row.tag_id),
    );

    const sameGenre = primaryLink ? await repo.listTitleGenresByGenre(primaryLink.genre_id) : [];
    const candidateIds = new Set(sameGenre.map((row) => row.title_id));

    if (moodLinks.length) {
      const tagIds = moodLinks.map((row) => row.tag_id);
      const tagged = await repo.listTitleTagsByTitleIds([...states.keys()]);
      for (const row of tagged ?? []) if (tagIds.includes(row.tag_id)) candidateIds.add(row.title_id);
    }

    const items = [...candidateIds]
      .filter((id) => {
        if (id === source.title_id) return false;
        const candidate = states.get(id);
        if (!candidate || !candidate.visible || candidate.upcoming) return false;
        return !(progressRows ?? []).some((row) => row.title_id === id);
      })
      .slice(0, BECAUSE_ITEMS_LIMIT)
      .map((id) => {
        const candidate = states.get(id);
        return {
          title_id: id,
          slug: candidate.title.slug,
          name: candidate.title.original_title,
          type: candidate.title.type,
          year: num(candidate.title.release_year) || null,
          maturity_code: candidate.title.maturity_code ?? "",
          poster_url: candidate.poster_url,
          landscape_url: candidate.landscape_url,
          is_locked: candidate.locked,
        };
      });

    if (items.length) {
      rows.push({
        source_title_id: source.title_id,
        source_name: state.title.original_title,
        source_slug: state.title.slug,
        items,
      });
    }
  }
  return rows;
}

/** A reminder may only be set on a title that is not out yet. */
export function assertRemindable(state) {
  if (!state) throw notFound("not_found");
  if (!state.upcoming) throw validation("not_upcoming");
  return true;
}

/** Notifications: unread first, then newest. */
export function orderNotifications(rows) {
  return [...(rows ?? [])]
    .sort((left, right) => {
      const unread = (row) => (row.read_at ? 1 : 0);
      const diff = unread(left) - unread(right);
      if (diff !== 0) return diff;
      return (toMs(right.created_date) || 0) - (toMs(left.created_date) || 0);
    })
    .slice(0, NOTIFICATION_LIMIT)
    .map((row) => ({
      id: row.id,
      notification_type: row.notification_type,
      title: row.title,
      body: row.body ?? "",
      link: row.link ?? "",
      read_at: row.read_at ?? "",
      created_date: row.created_date ?? "",
    }));
}

function reminderEmail({ titleName, whenLabel }) {
  return {
    subject: `${titleName} is now available`,
    body: `${titleName} is now on the service and ready to watch.${whenLabel ? ` Released ${whenLabel}.` : ""}`,
  };
}

/**
 * reminders_dispatch — a title a profile asked about is now playable, and a new
 * episode of a series that profile follows is now visible.
 */
export async function dispatchReminders(repo, now = new Date().toISOString()) {
  const at = toMs(now) || Date.now();
  const [reminders, watchlist, progressRows, profiles, accounts, ratings] = await Promise.all([
    repo.listAllReminders(),
    repo.listAllWatchlist(),
    repo.listAllProgress(),
    repo.listAllProfiles(),
    repo.listAllAccounts(),
    repo.listRatings(),
  ]);

  const profileById = new Map((profiles ?? []).map((row) => [row.id, row]));
  const accountById = new Map((accounts ?? []).map((row) => [row.id, row]));

  const titleIds = [...new Set([
    ...(reminders ?? []).map((row) => row.title_id),
    ...(watchlist ?? []).map((row) => row.title_id),
    ...(progressRows ?? []).map((row) => row.title_id),
  ].filter(Boolean))];
  if (!titleIds.length) return { releases: 0, episodes: 0 };

  const [titles, windows] = await Promise.all([
    repo.listTitlesByIds(titleIds),
    repo.listLicenceWindowsByTitleIds(titleIds),
  ]);
  const titleById = new Map((titles ?? []).map((row) => [row.id, row]));
  const windowsByTitle = new Map();
  for (const row of windows ?? []) {
    const list = windowsByTitle.get(row.title_id) ?? [];
    list.push(row);
    windowsByTitle.set(row.title_id, list);
  }

  const playable = (title, profile, country) => {
    if (!title || title.status !== "published") return false;
    const publish = toMs(title.publish_at);
    if (Number.isFinite(publish) && publish > at) return false;
    const list = windowsByTitle.get(title.id) ?? [];
    if (!windowCoversCountry(list, country, at)) return false;
    const rating = (ratings ?? []).find((row) => row.id === title.maturity_rating_id);
    const limit = profile?.is_kids ? 7 : num(rating?.min_age, 18);
    return num(title.maturity_min_age ?? rating?.min_age, 0) <= limit;
  };

  let released = 0;
  for (const reminder of reminders ?? []) {
    if (reminder.notified_at) continue;
    const profile = profileById.get(reminder.profile_id);
    if (!profile) continue;
    const account = accountById.get(profile.account_id);
    const title = titleById.get(reminder.title_id);
    if (!account || !playable(title, profile, String(account.country ?? "").toUpperCase())) continue;

    const user = await repo.getUser(account.owner_user_id);
    await repo.createNotification({
      user_id: account.owner_user_id,
      profile_id: profile.id,
      notification_type: "release",
      title: title.original_title,
      body: `${title.original_title} is now available to watch.`,
      link: `/title/${title.slug}`,
    });
    if (user?.email) {
      const email = reminderEmail({ titleName: title.original_title, whenLabel: "" });
      await repo.createMessage({
        channel: "email",
        recipient: user.email,
        template_code: "reminder_release",
        payload: { subject: email.subject, body: email.body, title_id: title.id },
        status: "simulated",
        provider: "simulator",
        is_simulated: true,
      });
    }
    await repo.updateReminder(reminder.id, { notified_at: now, channel: reminder.channel || "in_app" });
    released += 1;
  }

  // New episodes for series a profile follows (My List or history).
  const seriesIds = [...new Set([
    ...(watchlist ?? []).map((row) => row.title_id),
    ...(progressRows ?? []).map((row) => row.title_id),
  ])].filter((id) => titleById.get(id)?.type === "series");

  let episodeCount = 0;
  if (seriesIds.length) {
    const releasedEpisodes = await loadPlayableEpisodes(repo, seriesIds, now);
    const recent = releasedEpisodes.filter((row) => {
      const release = toMs(row.release_at);
      return Number.isFinite(release) && at - release <= 30 * 24 * 60 * 60 * 1000;
    });
    const labels = await loadEpisodeLabels(repo, recent);
    const followers = new Map();
    for (const row of [...(watchlist ?? []), ...(progressRows ?? [])]) {
      const set = followers.get(row.title_id) ?? new Set();
      set.add(row.profile_id);
      followers.set(row.title_id, set);
    }

    for (const episode of recent) {
      const title = titleById.get(episode.title_id);
      if (!title) continue;
      for (const profileId of followers.get(episode.title_id) ?? []) {
        const profile = profileById.get(profileId);
        const account = profile ? accountById.get(profile.account_id) : null;
        if (!account) continue;
        if (!playable(title, profile, String(account.country ?? "").toUpperCase())) continue;
        const campaignId = `ep:${episode.id}`;
        const existing = await repo.findNotificationByCampaign(account.owner_user_id, campaignId);
        if (existing) continue;
        await repo.createNotification({
          user_id: account.owner_user_id,
          profile_id: profile.id,
          notification_type: "new_episode",
          title: title.original_title,
          body: `Episode ${num(episode.episode_number)} (${labels.labelFor(episode)}) is now available.`,
          link: `/title/${title.slug}`,
          campaign_id: campaignId,
        });
        episodeCount += 1;
      }
    }
  }

  return { releases: released, episodes: episodeCount };
}

export function historyItem(row, { states, labels, episodes }) {
  const state = states.get(row.title_id);
  const episode = row.episode_id ? (episodes ?? []).find((item) => item.id === row.episode_id) : null;
  return {
    id: row.id,
    title_id: row.title_id,
    episode_id: row.episode_id ?? "",
    slug: state?.title?.slug ?? "",
    name: state?.title?.original_title ?? "",
    poster_url: state?.poster_url ?? "",
    episode_label: episode ? labels.labelFor(episode) : "",
    episode_name: episode?.name ?? "",
    position_sec: num(row.position_sec),
    duration_sec: num(row.duration_sec),
    percent_watched: num(row.percent_watched),
    is_completed: row.is_completed === true,
    last_watched_at: row.last_watched_at ?? "",
  };
}

/* ============================== REPOSITORY (Base44) ===================== */

export { createPlaybackRepository } from "./playback.ts";

export default null;