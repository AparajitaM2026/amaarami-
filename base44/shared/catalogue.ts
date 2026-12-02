/**
 * Catalogue — portable.
 *
 * Shared by every P08/P09 backend function and by the publishing job. No Base44
 * import: the functions receive a repository object, so the Node.js API reuses
 * this file untouched.
 *
 * Rules
 * - A title belongs to a permission module by its type: movies → titles,
 *   series → series.
 * - Status only moves along STATUS_TRANSITIONS, each hop naming the action the
 *   caller needs. Rejecting an in-review title back to draft needs a comment.
 * - Entering review requires English copy, one primary genre, a maturity
 *   rating, a release year, a runtime (movies) and at least one episode (series).
 * - Every status change writes ContentStatusHistory and AuditLog.
 */

import { listResult } from "./list.ts";
import { validation, conflict, notFound } from "./authz.ts";
import { missingArtworkSlots } from "./artworkRules.ts";
import { hasReadyMainAsset } from "./videoRules.ts";
import { hasWindowCovering } from "./rightsRules.ts";

/* ============================== enums ==================================== */

export const TITLE_TYPES = Object.freeze(["movie", "series"]);

export const CONTENT_STATUSES = Object.freeze([
  "draft",
  "in_review",
  "approved",
  "scheduled",
  "published",
  "unpublished",
  "archived",
]);

export const TERRITORY_MODES = Object.freeze(["allow", "block"]);

export const TAG_TYPES = Object.freeze(["tag", "mood", "category"]);

export const CREDIT_ROLES = Object.freeze(["actor", "director", "writer", "producer", "music"]);

export const HISTORY_ENTITY_TYPES = Object.freeze(["title", "season", "episode"]);

/** Which permission module governs a title type. */
export function moduleForType(type) {
  return type === "series" ? "series" : "titles";
}

export function statusLabel(status) {
  return String(status ?? "").replace(/_/g, " ");
}

/* ============================== workflow ================================= */

/**
 * STATUS_TRANSITIONS[from][to] = { action, requires_comment?, is_reject? }
 * "archived" is reachable from every status except published.
 */
export const STATUS_TRANSITIONS = Object.freeze({
  draft: {
    in_review: { action: "edit" },
    archived: { action: "delete" },
  },
  in_review: {
    approved: { action: "approve" },
    draft: { action: "approve", requires_comment: true, is_reject: true },
    archived: { action: "delete" },
  },
  approved: {
    published: { action: "approve" },
    scheduled: { action: "approve", needs_future_publish_at: true },
    archived: { action: "delete" },
  },
  scheduled: {
    archived: { action: "delete" },
  },
  published: {
    unpublished: { action: "approve" },
  },
  unpublished: {
    published: { action: "approve" },
    archived: { action: "delete" },
  },
  archived: {},
});

export function transitionFor(fromStatus, toStatus) {
  return STATUS_TRANSITIONS[fromStatus]?.[toStatus] ?? null;
}

/** The buttons the workflow tab offers for a status. */
export function availableTransitions(fromStatus) {
  return Object.entries(STATUS_TRANSITIONS[fromStatus] ?? {}).map(([to, spec]) => ({
    to_status: to,
    ...spec,
  }));
}

export function normalizeStatusChange({ from_status, to_status, comment, publish_at }) {
  const spec = transitionFor(from_status, to_status);
  if (!spec) {
    throw validation(
      `A title that is ${statusLabel(from_status)} cannot move to ${statusLabel(to_status)}.`,
    );
  }
  if (!CONTENT_STATUSES.includes(to_status)) throw validation("Choose a valid status.");
  const note = String(comment ?? "").trim().slice(0, 1000);
  if (spec.requires_comment && !note) {
    throw validation("A comment is required when a title is sent back to draft.");
  }
  if (spec.needs_future_publish_at) {
    const when = toInstant(publish_at);
    if (!Number.isFinite(when) || when <= Date.now()) {
      throw validation("Scheduling needs a publish date in the future.");
    }
  }
  return { spec, comment: note, publish_at: publish_at || null };
}

/* ============================== helpers ================================== */

export function nowIso() {
  return new Date().toISOString();
}

const HAS_ZONE = /(?:z|[+-]\d{2}:?\d{2})$/i;

/** Milliseconds for an ISO string, reading a zone-less value as UTC. */
export function toInstant(value) {
  if (typeof value !== "string" || !value.trim()) return Number.NaN;
  const trimmed = value.trim();
  const withT = trimmed.includes("T") ? trimmed : trimmed.replace(" ", "T");
  const normalized = HAS_ZONE.test(withT) ? withT : `${withT}Z`;
  return Date.parse(normalized);
}

export function toIsoOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const instant = toInstant(String(value));
  if (!Number.isFinite(instant)) throw validation("Enter a valid date.");
  return new Date(instant).toISOString();
}

export function integerIn(value, { min, max, label, optional = false }) {
  if (value === null || value === undefined || value === "") {
    if (optional) return null;
    throw validation(`${label} is required.`);
  }
  const number = Number(value);
  if (!Number.isFinite(number) || Math.round(number) !== number) {
    throw validation(`${label} must be a whole number.`);
  }
  if (number < min || number > max) {
    throw validation(`${label} must be between ${min} and ${max}.`);
  }
  return number;
}

/** Lowercase, accent-free, dash separated. */
export function slugify(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 110);
}

export function normalizeSlug(value, fallback = "") {
  const slug = slugify(value || fallback);
  if (!slug) throw validation("A slug is required.");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw validation("Use lowercase letters, numbers and dashes for the slug.");
  }
  return slug;
}

export function normalizeTerritories(list) {
  const codes = (Array.isArray(list) ? list : [])
    .map((code) => String(code ?? "").trim().toUpperCase())
    .filter((code) => /^[A-Z]{2}$/.test(code));
  return [...new Set(codes)].sort();
}

export function normalizeName(value, label, maxLength = 120) {
  const name = String(value ?? "").trim().replace(/\s+/g, " ");
  if (!name) throw validation(`${label} is required.`);
  if (name.length > maxLength) throw validation(`${label} is limited to ${maxLength} characters.`);
  return name;
}

export function optionalText(value, maxLength) {
  return String(value ?? "").trim().slice(0, maxLength);
}

/* ============================== title input ============================== */

const CURRENT_YEAR = () => new Date().getUTCFullYear();

export function normalizeTitleInput(input) {
  const type = String(input?.type ?? "");
  if (!TITLE_TYPES.includes(type)) throw validation("Choose movie or series.");

  const original_title = normalizeName(input?.original_title, "The original title", 200);
  const slug = normalizeSlug(input?.slug, original_title);

  const releaseYear =
    input?.release_year === null || input?.release_year === undefined || input?.release_year === ""
      ? null
      : integerIn(input.release_year, { min: 1888, max: CURRENT_YEAR() + 5, label: "Release year" });

  const runtime =
    type === "movie"
      ? input?.runtime_min === null || input?.runtime_min === undefined || input?.runtime_min === ""
        ? null
        : integerIn(input.runtime_min, { min: 1, max: 600, label: "Runtime" })
      : null;

  const territory_mode = TERRITORY_MODES.includes(input?.territory_mode)
    ? input.territory_mode
    : "allow";

  const min_plan_tier =
    input?.min_plan_tier === null || input?.min_plan_tier === undefined || input?.min_plan_tier === ""
      ? 1
      : integerIn(input.min_plan_tier, { min: 1, max: 3, label: "Minimum plan tier" });

  const seconds = (value, label) =>
    value === null || value === undefined || value === ""
      ? null
      : integerIn(value, { min: 0, max: 86400, label });

  return {
    type,
    slug,
    original_title,
    release_year: releaseYear,
    runtime_min: runtime,
    maturity_rating_id: String(input?.maturity_rating_id ?? "").trim(),
    original_language_code: String(input?.original_language_code ?? "en").trim().toLowerCase().slice(0, 5),
    publish_at: toIsoOrNull(input?.publish_at),
    unpublish_at: toIsoOrNull(input?.unpublish_at),
    territory_mode,
    territories: normalizeTerritories(input?.territories),
    min_plan_tier,
    is_original: input?.is_original === true,
    intro_start_sec: seconds(input?.intro_start_sec, "Intro start"),
    intro_end_sec: seconds(input?.intro_end_sec, "Intro end"),
    credits_start_sec: seconds(input?.credits_start_sec, "Credits start"),
  };
}

export function normalizeLocalizationInput(input) {
  const language_code = String(input?.language_code ?? "").trim().toLowerCase();
  if (!language_code) throw validation("Choose a language.");
  return {
    language_code,
    name: normalizeName(input?.name, "The localized name", 120),
    synopsis_short: optionalText(input?.synopsis_short, 160),
    synopsis_long: optionalText(input?.synopsis_long, 2000),
    tagline: optionalText(input?.tagline, 120),
  };
}

export function normalizeGenreSelection(input) {
  const rows = Array.isArray(input?.genres)
    ? input.genres.filter((row) => row && row.genre_id)
    : (Array.isArray(input?.genre_ids) ? input.genre_ids : []).map((genre_id) => ({ genre_id }));
  const unique = [...new Set(rows.map((row) => String(row.genre_id)))];
  if (!unique.length) return [];
  const explicit = String(input?.primary_genre_id ?? "").trim();
  const flagged = rows.find((row) => row.is_primary)?.genre_id ?? "";
  const primary = explicit || flagged;
  if (!primary) throw validation("Mark exactly one genre as primary.");
  if (!unique.includes(String(primary))) {
    throw validation("The primary genre must be one of the selected genres.");
  }
  return unique.map((genre_id) => ({ genre_id, is_primary: genre_id === String(primary) }));
}

export function normalizeCreditRows(input) {
  const rows = Array.isArray(input?.credits) ? input.credits : [];
  return rows.map((row, index) => {
    const credit_role = String(row?.credit_role ?? "");
    if (!CREDIT_ROLES.includes(credit_role)) {
      throw validation(`Choose a credit role for every person (row ${index + 1}).`);
    }
    if (!row?.person_id) throw validation(`Every credit needs a person (row ${index + 1}).`);
    return {
      person_id: String(row.person_id),
      credit_role,
      character_name: optionalText(row.character_name, 120),
      sort_order: index + 1,
    };
  });
}

export function normalizeSeasonInput(input) {
  const season_number = integerIn(input?.season_number, { min: 1, max: 500, label: "Season number" });
  return {
    season_number,
    name: optionalText(input?.name, 120) || `Season ${season_number}`,
    synopsis: optionalText(input?.synopsis, 2000),
    release_year:
      input?.release_year === null || input?.release_year === undefined || input?.release_year === ""
        ? null
        : integerIn(input.release_year, { min: 1888, max: CURRENT_YEAR() + 5, label: "Release year" }),
  };
}

export function normalizeEpisodeInput(input) {
  const episode_number = integerIn(input?.episode_number, {
    min: 1,
    max: 2000,
    label: "Episode number",
  });
  const seconds = (value, label) =>
    value === null || value === undefined || value === ""
      ? null
      : integerIn(value, { min: 0, max: 86400, label });
  return {
    episode_number,
    name: normalizeName(input?.name, "The episode name", 200),
    synopsis: optionalText(input?.synopsis, 2000),
    runtime_min:
      input?.runtime_min === null || input?.runtime_min === undefined || input?.runtime_min === ""
        ? null
        : integerIn(input.runtime_min, { min: 1, max: 600, label: "Runtime" }),
    release_at: toIsoOrNull(input?.release_at),
    intro_start_sec: seconds(input?.intro_start_sec, "Intro start"),
    intro_end_sec: seconds(input?.intro_end_sec, "Intro end"),
    credits_start_sec: seconds(input?.credits_start_sec, "Credits start"),
  };
}

/* ============================== readiness ================================ */

/**
 * The checklist a title must pass. Every row carries `ok` and the stage it
 * gates: "review" before an editor submits, "publish" before it can go live.
 *
 * context: { title, localizations, genres, seasons, episodes, artworks,
 *           videoAssets, licenceWindows, now }
 */
export function readinessChecklist({
  title,
  localizations,
  genres,
  seasons,
  episodes,
  artworks,
  videoAssets,
  licenceWindows,
  now,
}) {
  const english = (localizations ?? []).find((row) => row.language_code === "en");
  const seasonRows = Array.isArray(seasons) ? seasons : [];
  const episodeRows = Array.isArray(episodes) ? episodes : [];
  const genreRows = Array.isArray(genres) ? genres : [];
  const isSeries = title?.type === "series";
  const seasonsWithEpisodes = seasonRows.filter((season) =>
    episodeRows.some((episode) => episode.season_id === season.id),
  ).length;

  const titleArtwork = (artworks ?? []).filter((row) => row.owner_id === title?.id);
  const missingSlots = missingArtworkSlots(titleArtwork, title?.id);
  const assets = Array.isArray(videoAssets) ? videoAssets : [];
  const readyEpisodeIds = new Set(
    assets
      .filter((row) => row.owner_type === "episode" && row.status === "ready" && row.asset_role === "main")
      .map((row) => row.owner_id),
  );
  const hasMain = isSeries
    ? episodeRows.some((episode) => readyEpisodeIds.has(episode.id))
    : hasReadyMainAsset(assets.filter((row) => row.owner_type === "title" && row.owner_id === title?.id));

  // A future publish date is checked at that date; publishing now is checked now.
  const publishInstant = toInstant(title?.publish_at);
  const requestedInstant = toInstant(String(now ?? ""));
  const nowInstant = Number.isFinite(requestedInstant) ? requestedInstant : Date.now();
  const at = Number.isFinite(publishInstant) && publishInstant > nowInstant ? publishInstant : nowInstant;
  const licensed = hasWindowCovering(licenceWindows ?? [], at);

  return [
    { key: "english_name", ok: Boolean(english?.name), stage: "review" },
    { key: "english_synopsis", ok: Boolean(english?.synopsis_short), stage: "review" },
    { key: "genre", ok: genreRows.length > 0, stage: "review" },
    { key: "one_primary_genre", ok: genreRows.filter((row) => row.is_primary).length === 1, stage: "review" },
    { key: "maturity_rating", ok: Boolean(title?.maturity_rating_id), stage: "review" },
    {
      key: "release_year",
      ok: Number.isFinite(Number(title?.release_year)) && Number(title?.release_year) > 0,
      stage: "review",
    },
    ...(isSeries
      ? [{ key: "episodes", ok: seasonsWithEpisodes > 0, stage: "review" }]
      : [{ key: "runtime", ok: Number(title?.runtime_min) > 0, stage: "review" }]),
    { key: "primary_poster", ok: !missingSlots.includes("poster"), stage: "publish" },
    { key: "primary_landscape", ok: !missingSlots.includes("landscape"), stage: "publish" },
    { key: "main_video", ok: hasMain, stage: "publish" },
    { key: "licence_window", ok: licensed, stage: "publish" },
  ];
}

/** Human labels for each readiness key, used in error messages and details. */
export const READINESS_LABELS = Object.freeze({
  english_name: "English name",
  english_synopsis: "English short synopsis",
  genre: "At least one genre",
  one_primary_genre: "Exactly one primary genre",
  maturity_rating: "Maturity rating",
  release_year: "Release year",
  episodes: "At least one season with episodes",
  runtime: "Runtime",
  primary_poster: "Primary poster",
  primary_landscape: "Primary landscape image",
  main_video: "A ready main video",
  licence_window: "An active licence window",
});

export function readinessLabel(key) {
  return READINESS_LABELS[key] ?? String(key);
}

/** The keys still missing, for one stage (or for every stage when omitted). */
export function missingReadinessKeys(checklist, stage = null) {
  return (Array.isArray(checklist) ? checklist : [])
    .filter((row) => !row.ok && (!stage || row.stage === stage))
    .map((row) => row.key);
}

/** The publishing gate: artwork, a ready main video, a covering window, English copy. */
export function checkPublishReadiness(context) {
  return missingReadinessKeys(readinessChecklist(context), "publish");
}

/** allow + empty list = worldwide; allow + list = only those; block + list = except those. */
export function isAvailableInCountry(mode, territories, country) {
  const code = String(country ?? "").trim().toUpperCase();
  if (!code) return true;
  const list = normalizeTerritories(territories);
  if (mode === "block") return !list.includes(code);
  return list.length === 0 || list.includes(code);
}

/**
 * Adds the read-only fields every catalogue list and editor needs: the English
 * name, the primary genre, the maturity code and season/episode counts.
 */
export async function decorateTitles(repo, rows) {
  const titles = Array.isArray(rows) ? rows : [];
  const ids = titles.map((row) => row.id);
  const [genreLinks, localizations, seasons, episodes, genreRows, ratings] = await Promise.all([
    repo.listTitleGenresByTitleIds(ids),
    repo.listLocalizationsByTitleIds(ids),
    repo.listSeasonsByTitleIds(ids),
    repo.listEpisodesByTitleIds(ids),
    repo.listGenres(),
    repo.listRatings(),
  ]);
  const genreById = new Map(genreRows.map((row) => [row.id, row]));
  const ratingById = new Map(ratings.map((row) => [row.id, row]));

  return titles.map((title) => {
    const links = genreLinks.filter((row) => row.title_id === title.id);
    const primary = links.find((row) => row.is_primary) ?? links[0];
    const english = localizations.find(
      (row) => row.title_id === title.id && row.language_code === "en",
    );
    return {
      ...title,
      name: english?.name || title.original_title,
      primary_genre: primary ? genreById.get(primary.genre_id)?.name ?? "" : "",
      genre_count: links.length,
      maturity_code: ratingById.get(title.maturity_rating_id)?.code ?? "",
      season_count: seasons.filter((row) => row.title_id === title.id).length,
      episode_count: episodes.filter((row) => row.title_id === title.id).length,
    };
  });
}

/* ============================== history + audit ========================== */

export function historyRow({ entity_type, entity_id, from_status, to_status, changed_by, comment = "" }) {
  return {
    entity_type,
    entity_id,
    from_status: from_status ?? "",
    to_status,
    changed_by: changed_by ?? "",
    comment: String(comment ?? "").slice(0, 1000),
  };
}

export function auditRow(user, req, { action, entity_type, entity_id = "", before = null, after = null }) {
  return {
    actor_user_id: user?.id ?? "system",
    actor_role: user?.role ?? "system",
    action,
    entity_type,
    entity_id,
    before,
    after,
    ip: (req?.headers?.get?.("x-forwarded-for") ?? "").split(",")[0].trim(),
    occurred_at: nowIso(),
  };
}

/* ============================== seed data ================================ */

export const LANGUAGE_SEEDS = Object.freeze([
  { code: "en", name: "English", native_name: "English", is_ui_language: true, is_rtl: false },
  { code: "fr", name: "French", native_name: "Français", is_ui_language: true, is_rtl: false },
  { code: "pt", name: "Portuguese", native_name: "Português", is_ui_language: false, is_rtl: false },
  { code: "ar", name: "Arabic", native_name: "العربية", is_ui_language: true, is_rtl: true },
  { code: "sw", name: "Swahili", native_name: "Kiswahili", is_ui_language: false, is_rtl: false },
  { code: "ha", name: "Hausa", native_name: "Hausa", is_ui_language: false, is_rtl: false },
  { code: "yo", name: "Yoruba", native_name: "Yorùbá", is_ui_language: false, is_rtl: false },
  { code: "am", name: "Amharic", native_name: "አማርኛ", is_ui_language: false, is_rtl: false },
  { code: "hi", name: "Hindi", native_name: "हिन्दी", is_ui_language: true, is_rtl: false },
  { code: "bn", name: "Bengali", native_name: "বাংলা", is_ui_language: true, is_rtl: false },
  { code: "ta", name: "Tamil", native_name: "தமிழ்", is_ui_language: false, is_rtl: false },
  { code: "te", name: "Telugu", native_name: "తెలుగు", is_ui_language: false, is_rtl: false },
  { code: "ml", name: "Malayalam", native_name: "മലയാളം", is_ui_language: false, is_rtl: false },
  { code: "kn", name: "Kannada", native_name: "ಕನ್ನಡ", is_ui_language: false, is_rtl: false },
  { code: "mr", name: "Marathi", native_name: "मराठी", is_ui_language: false, is_rtl: false },
]);

export const GENRE_SEEDS = Object.freeze([
  "Action",
  "Comedy",
  "Drama",
  "Thriller",
  "Romance",
  "Horror",
  "Crime",
  "Mystery",
  "Sci-Fi",
  "Fantasy",
  "Documentary",
  "Biography",
  "Family",
  "Kids",
  "Animation",
  "Music",
  "Sports",
]);

export const TAG_SEEDS = Object.freeze([
  { name: "Feel-good", tag_type: "mood" },
  { name: "Dark", tag_type: "mood" },
  { name: "Gripping", tag_type: "mood" },
  { name: "Inspiring", tag_type: "mood" },
  { name: "Heartwarming", tag_type: "mood" },
  { name: "Suspenseful", tag_type: "mood" },
  { name: "Award-winning", tag_type: "category" },
  { name: "Based on a true story", tag_type: "category" },
  { name: "Local favourite", tag_type: "category" },
]);

/** Idempotent: fills only the reference rows that are missing. */
export async function seedCatalogueReference(repo) {
  const created = { languages: 0, genres: 0, tags: 0 };

  const languageRows = await repo.listLanguages();
  const knownCodes = new Set(languageRows.map((row) => row.code));
  for (const seed of LANGUAGE_SEEDS) {
    if (knownCodes.has(seed.code)) continue;
    await repo.createLanguage({ ...seed });
    created.languages += 1;
  }

  const genreRows = await repo.listGenres();
  const knownGenreSlugs = new Set(genreRows.map((row) => row.slug));
  for (let index = 0; index < GENRE_SEEDS.length; index += 1) {
    const name = GENRE_SEEDS[index];
    const slug = slugify(name);
    if (knownGenreSlugs.has(slug)) continue;
    await repo.createGenre({ name, slug, sort_order: index + 1, is_active: true });
    created.genres += 1;
  }

  const tagRows = await repo.listTags();
  const knownTagSlugs = new Set(tagRows.map((row) => row.slug));
  for (const seed of TAG_SEEDS) {
    const slug = slugify(seed.name);
    if (knownTagSlugs.has(slug)) continue;
    await repo.createTag({ name: seed.name, slug, tag_type: seed.tag_type });
    created.tags += 1;
  }

  return created;
}

/**
 * The one title status transition: permission, readiness, publishing checks,
 * ContentStatusHistory and AuditLog. Shared by title_changeStatus and the bulk
 * action so both behave identically.
 */
export async function applyTitleStatusChange(repo, guard, user, input, req) {
  const title = await repo.getTitle(String(input?.id ?? ""));
  if (!title || title.deleted_at) throw notFound("That title no longer exists.");
  const module = moduleForType(title.type);
  const toStatus = String(input?.to_status ?? "");

  const { spec, comment } = normalizeStatusChange({
    from_status: title.status,
    to_status: toStatus,
    comment: input?.comment,
    publish_at: input?.publish_at ?? title.publish_at,
  });
  await guard(module, spec.action);

  if (toStatus === "in_review") {
    const [localizations, genreLinks, seasons, episodes] = await Promise.all([
      repo.listLocalizations(title.id),
      repo.listTitleGenres(title.id),
      repo.listSeasons(title.id),
      repo.listEpisodesByTitle(title.id),
    ]);
    const missing = missingReadinessKeys(
      readinessChecklist({ title, localizations, genres: genreLinks, seasons, episodes }),
      "review",
    );
    if (missing.length) {
      throw validation(
        `This title is not ready for review yet. Still needed: ${missing.map(readinessLabel).join(", ")}.`,
        { stage: "review", blockers: missing },
      );
    }
  }

  if (
    (toStatus === "published" || toStatus === "scheduled") &&
    (title.status === "approved" || title.status === "unpublished")
  ) {
    const [localizations, genreLinks, seasons, episodes] = await Promise.all([
      repo.listLocalizations(title.id),
      repo.listTitleGenres(title.id),
      repo.listSeasons(title.id),
      repo.listEpisodesByTitle(title.id),
    ]);
    const [artworks, titleAssets, episodeAssets, windows] = await Promise.all([
      repo.listArtworksByOwners("title", [title.id]),
      repo.listVideoAssetsByOwnerIds("title", [title.id]),
      repo.listVideoAssetsByOwnerIds("episode", episodes.map((row) => row.id)),
      repo.listLicenceWindowsByTitleIds([title.id]),
    ]);
    const context = {
      title: {
        ...title,
        publish_at: toStatus === "published" ? nowIso() : input?.publish_at ?? title.publish_at,
      },
      localizations,
      genres: genreLinks,
      seasons,
      episodes,
      artworks,
      videoAssets: [...titleAssets, ...episodeAssets],
      licenceWindows: windows,
      now: nowIso(),
    };
    const blockers = checkPublishReadiness(context);
    if (blockers.length) {
      throw validation(
        `This title cannot be published yet. Still needed: ${blockers.map(readinessLabel).join(", ")}.`,
        { stage: "publish", blockers },
      );
    }
  }

  const patch = { status: toStatus };
  if (toStatus === "published" && !title.publish_at) patch.publish_at = nowIso();
  if (toStatus === "scheduled" && input?.publish_at) {
    patch.publish_at = toIsoOrNull(input.publish_at);
  }

  const saved = await repo.updateTitle(title.id, patch);

  await repo.createHistory(
    historyRow({
      entity_type: "title",
      entity_id: title.id,
      from_status: title.status,
      to_status: toStatus,
      changed_by: user?.id,
      comment,
    }),
  );
  await repo.createAudit(
    auditRow(user, req, {
      action: spec.is_reject ? "catalogue.title.reject" : "catalogue.title.status",
      entity_type: "Title",
      entity_id: title.id,
      before: { status: title.status },
      after: { status: toStatus, comment },
    }),
  );
  return saved;
}

/* ============================== repository =============================== */

export function createCatalogueRepository(base44) {
  const db = base44.asServiceRole.entities;
  const languages = db.Language;
  const genres = db.Genre;
  const tags = db.Tag;
  const people = db.Person;
  const titles = db.Title;
  const localizations = db.TitleLocalization;
  const titleGenres = db.TitleGenre;
  const titleTags = db.TitleTag;
  const titleCredits = db.TitleCredit;
  const seasons = db.Season;
  const episodes = db.Episode;
  const history = db.ContentStatusHistory;
  const auditLog = db.AuditLog;
  const ratings = db.MaturityRating;
  const users = db.User;
  const artworks = db.Artwork;
  const videoAssets = db.VideoAsset;
  const licenceWindows = db.LicenceWindow;

  return {
    /* languages */
    listLanguages: () => languages.filter({}, "name", 200),
    async findLanguageByCode(code) {
      const rows = await languages.filter({ code }, "-created_date", 1);
      return rows[0] ?? null;
    },
    getLanguage: (id) => languages.get(id).catch(() => null),
    createLanguage: (data) => languages.create(data),
    updateLanguage: (id, patch) => languages.update(id, patch),

    /* genres */
    listGenres: () => genres.filter({}, "sort_order", 200),
    getGenre: (id) => genres.get(id).catch(() => null),
    async findGenreBySlug(slug) {
      const rows = await genres.filter({ slug }, "-created_date", 1);
      return rows[0] ?? null;
    },
    async findGenreByName(name) {
      const rows = await genres.filter({ name }, "-created_date", 1);
      return rows[0] ?? null;
    },
    createGenre: (data) => genres.create(data),
    updateGenre: (id, patch) => genres.update(id, patch),

    /* tags */
    listTags: (query = {}) => tags.filter(query, "name", 200),
    getTag: (id) => tags.get(id).catch(() => null),
    async findTagBySlug(slug) {
      const rows = await tags.filter({ slug }, "-created_date", 1);
      return rows[0] ?? null;
    },
    createTag: (data) => tags.create(data),
    updateTag: (id, patch) => tags.update(id, patch),
    deleteTag: (id) => tags.delete(id),
    async listTagUsage(tagId) {
      return titleTags.filter({ tag_id: tagId }, "-created_date", 1);
    },

    /* people */
    listPeople: () => people.filter({}, "name", 200),
    getPerson: (id) => people.get(id).catch(() => null),
    async findPersonByName(name) {
      const rows = await people.filter({ name }, "-created_date", 1);
      return rows[0] ?? null;
    },
    createPerson: (data) => people.create(data),
    updatePerson: (id, patch) => people.update(id, patch),
    deletePerson: (id) => people.delete(id),
    async listCreditsByPerson(personId) {
      return titleCredits.filter({ person_id: personId }, "-created_date", 100);
    },
    async listCreditsByPersonIds(personIds) {
      if (!personIds.length) return [];
      return titleCredits.filter({ person_id: { $in: personIds } }, "-created_date", 500);
    },

    /* titles */
    listTitles: (query = {}, sort = "-updated_date", limit = 200) => titles.filter(query, sort, limit),
    getTitle: (id) => titles.get(id).catch(() => null),
    async findTitleBySlug(slug) {
      const rows = await titles.filter({ slug }, "-created_date", 1);
      return rows[0] ?? null;
    },
    createTitle: (data) => titles.create(data),
    updateTitle: (id, patch) => titles.update(id, patch),
    async listTitlesBySlugPrefix(prefix) {
      return titles.filter({ slug: { $regex: `^${prefix}` } }, "-created_date", 200);
    },

    /* artwork, video and licence rights (read side used by the readiness gate) */
    listArtworks(ownerType, ownerId) {
      return artworks.filter({ owner_type: ownerType, owner_id: ownerId }, "-created_date", 60);
    },
    async listArtworksByOwners(ownerType, ownerIds) {
      if (!ownerIds?.length) return [];
      return artworks.filter({ owner_type: ownerType, owner_id: { $in: ownerIds } }, "-created_date", 500);
    },
    async listVideoAssetsByOwner(ownerType, ownerId) {
      return videoAssets.filter({ owner_type: ownerType, owner_id: ownerId }, "-created_date", 100);
    },
    async listVideoAssetsByOwnerIds(ownerType, ownerIds) {
      if (!ownerIds?.length) return [];
      return videoAssets.filter(
        { owner_type: ownerType, owner_id: { $in: ownerIds } },
        "-created_date",
        500,
      );
    },
    listLicenceWindowsByTitle(titleId) {
      return licenceWindows.filter({ title_id: titleId }, "start_at", 100);
    },
    async listLicenceWindowsByTitleIds(titleIds) {
      if (!titleIds?.length) return [];
      return licenceWindows.filter({ title_id: { $in: titleIds } }, "start_at", 1000);
    },

    /* localisations */
    async listLocalizations(titleId) {
      return localizations.filter({ title_id: titleId }, "language_code", 100);
    },
    async findLocalization(titleId, languageCode) {
      const rows = await localizations.filter(
        { title_id: titleId, language_code: languageCode },
        "-created_date",
        1,
      );
      return rows[0] ?? null;
    },
    createLocalization: (data) => localizations.create(data),
    updateLocalization: (id, patch) => localizations.update(id, patch),
    async deleteLocalizationsByTitle(titleId) {
      return localizations.deleteMany({ title_id: titleId });
    },

    /* title joins */
    async listTitleGenres(titleId) {
      return titleGenres.filter({ title_id: titleId }, "-created_date", 50);
    },
    createTitleGenres: (rows) => titleGenres.bulkCreate(rows),
    async deleteTitleGenres(titleId) {
      return titleGenres.deleteMany({ title_id: titleId });
    },
    async listTitleTags(titleId) {
      return titleTags.filter({ title_id: titleId }, "-created_date", 100);
    },
    createTitleTags: (rows) => titleTags.bulkCreate(rows),
    async deleteTitleTags(titleId) {
      return titleTags.deleteMany({ title_id: titleId });
    },
    async listTitleCredits(titleId) {
      return titleCredits.filter({ title_id: titleId }, "sort_order", 200);
    },
    createTitleCredits: (rows) => titleCredits.bulkCreate(rows),
    async deleteTitleCredits(titleId) {
      return titleCredits.deleteMany({ title_id: titleId });
    },
    async deleteTitleCreditsByPerson(personId) {
      return titleCredits.deleteMany({ person_id: personId });
    },

    /* seasons + episodes */
    async listSeasons(titleId) {
      return seasons.filter({ title_id: titleId }, "season_number", 100);
    },
    getSeason: (id) => seasons.get(id).catch(() => null),
    async findSeasonByNumber(titleId, seasonNumber) {
      const rows = await seasons.filter(
        { title_id: titleId, season_number: seasonNumber },
        "-created_date",
        1,
      );
      return rows[0] ?? null;
    },
    createSeason: (data) => seasons.create(data),
    updateSeason: (id, patch) => seasons.update(id, patch),
    deleteSeason: (id) => seasons.delete(id),
    async listEpisodes(seasonId) {
      return episodes.filter({ season_id: seasonId }, "episode_number", 300);
    },
    async listEpisodesByTitle(titleId) {
      return episodes.filter({ title_id: titleId }, "episode_number", 500);
    },
    async listEpisodesBySeasonIds(seasonIds) {
      if (!seasonIds.length) return [];
      return episodes.filter({ season_id: { $in: seasonIds } }, "episode_number", 500);
    },
    getEpisode: (id) => episodes.get(id).catch(() => null),
    async findEpisodeByNumber(seasonId, episodeNumber) {
      const rows = await episodes.filter(
        { season_id: seasonId, episode_number: episodeNumber },
        "-created_date",
        1,
      );
      return rows[0] ?? null;
    },
    createEpisode: (data) => episodes.create(data),
    updateEpisode: (id, patch) => episodes.update(id, patch),
    deleteEpisode: (id) => episodes.delete(id),
    async deleteEpisodesBySeason(seasonId) {
      return episodes.deleteMany({ season_id: seasonId });
    },
    async deleteEpisodesByTitle(titleId) {
      return episodes.deleteMany({ title_id: titleId });
    },

    /* bulk catalogue lookups (list enrichment, samples, deletion) */
    async listTitleGenresByGenre(genreId) {
      return titleGenres.filter({ genre_id: genreId }, "-created_date", 1000);
    },
    async listLocalizationsByLanguage(languageCode) {
      return localizations.filter({ language_code: languageCode }, "-created_date", 1000);
    },
    async listSeasonsByTitleIds(titleIds) {
      if (!titleIds.length) return [];
      return seasons.filter({ title_id: { $in: titleIds } }, "season_number", 500);
    },
    async listEpisodesByTitleIds(titleIds) {
      if (!titleIds.length) return [];
      return episodes.filter({ title_id: { $in: titleIds } }, "episode_number", 1000);
    },
    async deleteTitlesByIds(titleIds) {
      if (!titleIds.length) return;
      return titles.deleteMany({ id: { $in: titleIds } });
    },
    async deleteLocalizationsByTitleIds(titleIds) {
      if (!titleIds.length) return;
      return localizations.deleteMany({ title_id: { $in: titleIds } });
    },
    async deleteTitleGenresByTitleIds(titleIds) {
      if (!titleIds.length) return;
      return titleGenres.deleteMany({ title_id: { $in: titleIds } });
    },
    async deleteTitleTagsByTitleIds(titleIds) {
      if (!titleIds.length) return;
      return titleTags.deleteMany({ title_id: { $in: titleIds } });
    },
    async deleteTitleCreditsByTitleIds(titleIds) {
      if (!titleIds.length) return;
      return titleCredits.deleteMany({ title_id: { $in: titleIds } });
    },
    async deleteEpisodesByTitleIds(titleIds) {
      if (!titleIds.length) return;
      return episodes.deleteMany({ title_id: { $in: titleIds } });
    },
    async deleteSeasonsByIds(seasonIds) {
      if (!seasonIds.length) return;
      return seasons.deleteMany({ id: { $in: seasonIds } });
    },

    /* history + audit */
    async listHistory(entityType, entityId) {
      return history.filter({ entity_type: entityType, entity_id: entityId }, "created_date", 100);
    },
    async listHistoryForEntities(entityType, entityIds) {
      if (!entityIds.length) return [];
      return history.filter(
        { entity_type: entityType, entity_id: { $in: entityIds } },
        "created_date",
        1000,
      );
    },
    async deleteHistoryForEntities(entityType, entityIds) {
      if (!entityIds.length) return;
      return history.deleteMany({ entity_type: entityType, entity_id: { $in: entityIds } });
    },
    createHistory: (row) => history.create(row),
    createAudit: (row) => auditLog.create(row),

    async listLocalizationsByTitleIds(titleIds) {
      if (!titleIds.length) return [];
      return localizations.filter({ title_id: { $in: titleIds } }, "language_code", 1000);
    },
    async listTitleGenresByTitleIds(titleIds) {
      if (!titleIds.length) return [];
      return titleGenres.filter({ title_id: { $in: titleIds } }, "-created_date", 1000);
    },
    async listTitleTagsByTitleIds(titleIds) {
      if (!titleIds.length) return [];
      return titleTags.filter({ title_id: { $in: titleIds } }, "-created_date", 1000);
    },

    /* reference lookups */
    listRatings: () => ratings.filter({}, "min_age", 50),
    getRating: (id) => ratings.get(id).catch(() => null),
    async listUsersByIds(ids) {
      const unique = [...new Set((ids ?? []).filter(Boolean))];
      if (!unique.length) return [];
      return users.filter({ id: { $in: unique } }, "-created_date", 200);
    },
  };
}

/** Paginates an already filtered list into the standard envelope. */
export function paginate(rows, page = 1, pageSize = 25) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const size = Math.max(1, Number(pageSize) || 25);
  const current = Math.max(1, Number(page) || 1);
  const start = (current - 1) * size;
  return listResult(safeRows.slice(start, start + size), current, size);
}

export default createCatalogueRepository;