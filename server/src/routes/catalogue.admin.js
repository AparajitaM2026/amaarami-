import crypto from "crypto";
import { prisma } from "../lib/prisma.js";
import { adminStore } from "../lib/adminStore.js";
import { titleCredits } from "../lib/credits.js";
import { checkChannels, healthOf, probeStream } from "../lib/liveHealth.js";
import { conflict, date, invalid, list, missing, paged, slugify, text, webAddress, whole } from "../lib/handlers.js";
import { homeFeed, ROW_LIMIT, ROW_TYPES, rowTypeOf } from "../lib/homeFeed.js";
import { dropMeta, metaOf, saveMeta, storeMap } from "../lib/storeMeta.js";
import { viewDays } from "../lib/viewStats.js";

/**
 * Admin: titles, series, videos, live channels, shorts, home rows and banners.
 * Fields the database has no column for live in the admin store, keyed by id:
 * title_meta, live_meta, short_meta, row_meta.
 */

const pick = (source, keys) =>
  Object.fromEntries(keys.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]));
const audit = (request, action, entity, details) =>
  adminStore.addAudit(request.user?.email, action, entity, details);

/** The wanted slug, or the same with -2, -3… when another row has it. */
async function freeSlug(model, wanted, ownId) {
  const base = slugify(wanted) || crypto.randomUUID().slice(0, 8);
  for (let n = 1; ; n += 1) {
    const slug = n === 1 ? base : `${base}-${n}`;
    const taken = await model.findUnique({ where: { slug }, select: { id: true } });
    if (!taken || taken.id === ownId) return slug;
  }
}

/* ------------------------------ titles ------------------------------ */

const TRANSITIONS = {
  draft: ["in_review", "published", "scheduled", "archived"],
  in_review: ["published", "scheduled", "draft", "archived"],
  approved: ["published", "scheduled", "draft", "archived"],
  scheduled: ["published", "draft", "archived"],
  published: ["draft", "archived"],
  archived: ["draft"],
};
const ACTION_FOR = { published: "publish", scheduled: "publish", archived: "delete" };

const TITLE_INCLUDE = {
  localizations: true,
  genres: { include: { genre: true } },
  seasons: { orderBy: { season_number: "asc" }, include: { episodes: { orderBy: { episode_number: "asc" } } } },
};

const shapeEpisode = (row) => ({ ...row, name: row.title });
const shapeSeason = (row) => ({
  ...row,
  name: row.title,
  episode_count: row.episodes?.length || 0,
  episodes: row.episodes?.map(shapeEpisode),
});

function shapeTitle(title) {
  const meta = metaOf("title_meta", title.id);
  const primaryId = title.genres.some((row) => row.genre_id === meta.primary_genre_id)
    ? meta.primary_genre_id
    : title.genres[0]?.genre_id;
  const genres = title.genres.map((row) => ({
    genre_id: row.genre_id,
    name: row.genre?.name || "",
    is_primary: row.genre_id === primaryId,
  }));
  const english = title.localizations.find((row) => row.language_code === "en");
  return {
    ...title,
    unpublish_at: meta.unpublish_at || null,
    name: english?.title || title.original_title,
    localizations: title.localizations.map((row) => ({ ...row, name: row.title })),
    genres,
    primary_genre: genres.find((row) => row.is_primary)?.name || "",
    maturity_code: title.maturity_rating_id || "",
    poster_url: title.poster_artwork_url,
    hero_url: title.hero_artwork_url,
    seasons: title.seasons.map(shapeSeason),
    season_count: title.seasons.length,
    episode_count: title.seasons.reduce((sum, row) => sum + row.episodes.length, 0),
    type_module: title.type === "series" ? "series" : "titles",
  };
}

/** What a title needs before it can be published. */
function readinessOf(title) {
  const english = title.localizations.find((row) => row.language_code === "en") || title.localizations[0];
  const isSeries = title.type === "series";
  const episodes = title.seasons.flatMap((row) => row.episodes);
  const check = (stage, key, ok) => ({ stage, key, ok: Boolean(ok) });
  return [
    check("review", "english_name", english?.title),
    check("review", "english_synopsis", english?.synopsis_short),
    check("review", "genre", title.genres.length),
    check("review", "maturity_rating", title.maturity_rating_id),
    check("review", "release_year", title.release_year),
    ...(isSeries ? [check("review", "episodes", episodes.length)] : []),
    check("publish", "primary_poster", title.poster_artwork_url),
    check("publish", "primary_landscape", title.hero_artwork_url),
    check("publish", "main_video", isSeries ? episodes.some((row) => row.video_asset_id) : title.video_asset_id),
  ];
}

async function loadTitle(id) {
  const title = await prisma.title.findUnique({ where: { id: String(id || "") }, include: TITLE_INCLUDE });
  if (!title) throw missing("That title no longer exists.");
  return title;
}

const MISSING_LABELS = { primary_poster: "a poster", primary_landscape: "a landscape image", main_video: "a video" };

async function changeTitleStatus(request, { id, to_status, comment = "", publish_at }) {
  const title = await loadTitle(id);
  if (title.status === to_status) return title;
  if (!(TRANSITIONS[title.status] || TRANSITIONS.draft).includes(to_status)) {
    throw conflict(`A title that is ${title.status} cannot become ${to_status}.`);
  }
  const data = { status: to_status };
  if (to_status === "published" || to_status === "scheduled") {
    const open = readinessOf(title).filter((row) => row.stage === "publish" && !row.ok);
    if (open.length) throw conflict(`Add ${open.map((row) => MISSING_LABELS[row.key]).join(", ")} first.`);
    const now = new Date();
    if (to_status === "scheduled") {
      const when = date(publish_at) || title.publish_at;
      if (!when || when <= now) throw invalid("Choose a future date and time.");
      data.publish_at = when;
    } else if (!title.publish_at || title.publish_at > now) {
      data.publish_at = now;
    }
  }
  const updated = await prisma.title.update({ where: { id: title.id }, data });
  saveMeta("title_meta", title.id, {
    history: [
      {
        id: crypto.randomUUID(),
        from_status: title.status,
        to_status,
        comment: text(comment, 1000),
        created_at: new Date().toISOString(),
        actor_email: request.user.email,
      },
      ...(metaOf("title_meta", title.id).history || []),
    ].slice(0, 50),
  });
  audit(request, `catalogue.title.${to_status}`, "titles", { title_id: title.id, title: title.original_title });
  return updated;
}

/* ------------------------------ videos ------------------------------ */

/** Every video that a title or an episode uses, with its owner and role. */
async function videoAssets({ owner_type, owner_id, status, asset_role }) {
  const [titles, episodes] = await Promise.all([
    owner_type === "episode"
      ? []
      : prisma.title.findMany({
          where: owner_id ? { id: owner_id } : {},
          select: { id: true, original_title: true, video_asset_id: true, trailer_asset_id: true },
          orderBy: { original_title: "asc" },
        }),
    owner_type === "title"
      ? []
      : prisma.episode.findMany({
          where: owner_id ? { id: owner_id } : {},
          include: { season_ref: { include: { title_ref: { select: { original_title: true } } } } },
        }),
  ]);
  const links = [
    ...titles.flatMap((title) => {
      const owner = { owner_type: "title", owner_id: title.id, owner_name: title.original_title };
      return [
        { ...owner, asset: title.video_asset_id, asset_role: "main" },
        { ...owner, asset: title.trailer_asset_id, asset_role: "trailer" },
      ];
    }),
    ...episodes.map((episode) => ({
      asset: episode.video_asset_id,
      asset_role: "main",
      owner_type: "episode",
      owner_id: episode.id,
      owner_name: `S${episode.season_ref.season_number} E${episode.episode_number} · ${episode.title}`,
      title_name: episode.season_ref.title_ref.original_title,
    })),
  ].filter((row) => row.asset);
  const rows = await prisma.videoAsset.findMany({ where: { id: { in: links.map((row) => row.asset) } } });
  const byId = new Map(rows.map((row) => [row.id, row]));
  return links
    .filter((row) => byId.has(row.asset))
    .map(({ asset: id, ...link }) => {
      const asset = byId.get(id);
      return { ...asset, ...link, playback_ref: asset.playback_url, max_resolution: asset.resolution };
    })
    .filter((row) => (!status || row.status === status) && (!asset_role || row.asset_role === asset_role));
}

/* --------------------------- live channels --------------------------- */

const LIVE_CATEGORIES = ["news", "entertainment", "sports", "movies", "music", "kids", "religious", "other"];
const LIVE_META_FIELDS = [
  "description",
  "category",
  "licensor_name",
  "contract_ref",
  "contract_start",
  "contract_end",
  "signed_confirmed_by",
  "signed_confirmed_at",
];

/** A channel as the admin screens read it. */
function shapeChannel(channel, viewersToday = {}) {
  const meta = metaOf("live_meta", channel.id);
  const { checks } = healthOf(channel.id);
  const now = new Date();
  const end = meta.contract_end ? new Date(meta.contract_end) : null;
  const started = !meta.contract_start || new Date(meta.contract_start) <= now;
  const latest = checks[0];
  const items = [
    { key: "manifest", ok: Boolean(latest) && latest.result !== "down" },
    { key: "licensor", ok: Boolean(meta.licensor_name), optional: true },
    { key: "contract_dates", ok: Boolean(end) && end >= now && started, optional: true },
    { key: "signed", ok: Boolean(meta.signed_confirmed_at), optional: true },
  ];
  return {
    description: "",
    category: "entertainment",
    sort_order: 0,
    ...meta,
    id: channel.id,
    name: channel.name,
    slug: channel.slug,
    logo: channel.logo_url || "",
    stream_url: channel.stream_url,
    status: channel.is_active ? "active" : meta.suspended_at ? "suspended" : "draft",
    contract_days_left: end ? Math.ceil((end - now) / 86400000) : null,
    health_status: latest?.result || "unknown",
    last_checked_at: latest?.checked_at || null,
    viewers_today: viewersToday[channel.id]?.plays || 0,
    checklist: { items, ready: items.every((row) => row.ok || row.optional) },
  };
}

async function loadChannel(id) {
  const channel = await prisma.liveChannel.findUnique({ where: { id: String(id || "") } });
  if (!channel) throw missing("That channel no longer exists.");
  return channel;
}

const viewersToday = () => viewDays(1)[0].channels;

const liveActions = {
  options: () => ({
    categories: LIVE_CATEGORIES,
    statuses: ["active", "draft", "suspended"],
    can_manage: true,
    can_activate: true,
  }),

  async list({ q = "", status, category, health }) {
    const channels = await prisma.liveChannel.findMany();
    const needle = text(q).toLowerCase();
    const today = viewersToday();
    const rows = channels
      .map((channel) => shapeChannel(channel, today))
      .filter(
        (row) =>
          (!needle || row.name.toLowerCase().includes(needle)) &&
          (!status || row.status === status) &&
          (!category || row.category === category) &&
          (!health || row.health_status === health),
      )
      .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
    return { channels: rows, total: rows.length };
  },

  async get({ channel_id }) {
    const channel = await loadChannel(channel_id);
    return { channel: shapeChannel(channel, viewersToday()), checks: healthOf(channel.id).checks };
  },

  async upsert(input, request) {
    const id = input.channel_id;
    const name = text(input.name, 120);
    if (!name) throw invalid("Give the channel a name.");
    if (input.category && !LIVE_CATEGORIES.includes(input.category)) throw invalid("Choose a category from the list.");
    const data = {
      name,
      slug: await freeSlug(prisma.liveChannel, input.slug || name, id),
      stream_url: webAddress(input.stream_url, "The stream address"),
      logo_url: input.logo ? webAddress(input.logo, "The logo address") : null,
    };
    // A new channel stays off the site until it is activated.
    const channel = id
      ? await prisma.liveChannel.update({ where: { id }, data })
      : await prisma.liveChannel.create({ data: { ...data, is_active: false } });
    saveMeta("live_meta", channel.id, { ...pick(input, LIVE_META_FIELDS), sort_order: whole(input.sort_order) || 0 });
    audit(request, id ? "live_channel.update" : "live_channel.create", "live_channels", { channel_id: channel.id, name });
    return { channel: shapeChannel(channel) };
  },

  async activate({ channel_id }, request) {
    await loadChannel(channel_id);
    const { results } = await checkChannels(channel_id);
    if (results[0]?.result === "down") throw conflict(`The stream is not working: ${results[0].message}`);
    const channel = await prisma.liveChannel.update({ where: { id: channel_id }, data: { is_active: true } });
    saveMeta("live_meta", channel.id, { suspended_at: null, suspended_reason: "" });
    audit(request, "live_channel.activate", "live_channels", { channel_id, name: channel.name });
    return { channel: shapeChannel(channel) };
  },

  async suspend({ channel_id, reason }, request) {
    const channel = await prisma.liveChannel.update({ where: { id: channel_id }, data: { is_active: false } });
    const suspended_reason = text(reason, 400);
    saveMeta("live_meta", channel.id, { suspended_at: new Date().toISOString(), suspended_reason });
    audit(request, "live_channel.suspend", "live_channels", { channel_id, name: channel.name, reason: suspended_reason });
    return { channel: shapeChannel(channel) };
  },

  testStream: ({ url }) => probeStream(url),
};

/* ------------------------------- shorts ------------------------------ */

const SHORT_STATUSES = ["draft", "in_review", "published", "archived"];

/** The film each clip belongs to: Map(short id → title). */
async function linkedTitles(shorts) {
  const wanted = new Map(shorts.map((row) => [row.id, metaOf("short_meta", row.id).linked_title_id]));
  const ids = [...wanted.values()].filter(Boolean);
  if (!ids.length) return new Map();
  const titles = await prisma.title.findMany({
    where: { id: { in: ids } },
    select: { id: true, slug: true, original_title: true, status: true },
  });
  const byId = new Map(titles.map((row) => [row.id, row]));
  return new Map([...wanted].map(([id, titleId]) => [id, byId.get(titleId)]).filter(([, title]) => title));
}

/** Same, for viewers: only films they can open. */
export async function publishedShortLinks(shorts) {
  return new Map([...(await linkedTitles(shorts))].filter(([, title]) => title.status === "published"));
}

function shapeShort(short, links) {
  const linked = links.get(short.id);
  return {
    ...short,
    short_id: short.id,
    video_file: short.playback_url,
    poster_image: short.thumbnail_url || "",
    linked_title_id: linked?.id || "",
    linked_title_name: linked?.original_title || "",
    views: short.views_count,
    likes: short.likes_count,
    rejection_reason: metaOf("short_meta", short.id).rejection_reason || "",
  };
}

async function loadShort(id) {
  const short = await prisma.short.findUnique({ where: { id: String(id || "") } });
  if (!short) throw missing("That clip no longer exists.");
  return short;
}

async function setShortStatus(request, id, status, comment = "") {
  if (!SHORT_STATUSES.includes(status)) throw invalid("That status is not available.");
  const before = await loadShort(id);
  if (before.status === status) return { short: before };
  const short = await prisma.short.update({
    where: { id: before.id },
    data: { status, ...(status === "published" ? { publish_at: new Date() } : {}) },
  });
  const note = text(comment, 400);
  saveMeta("short_meta", short.id, {
    rejection_reason: status === "draft" ? note : "",
    history: [
      {
        id: crypto.randomUUID(),
        from_status: before.status,
        to_status: status,
        comment: note,
        created_date: new Date().toISOString(),
      },
      ...(metaOf("short_meta", short.id).history || []),
    ].slice(0, 50),
  });
  audit(request, `short.${status}`, "shorts", { short_id: short.id, title: short.title });
  return { short };
}

async function saveShort(input, request) {
  const id = input.short_id;
  const title = text(input.title, 80);
  if (!title) throw invalid("Give the clip a title.");
  if (!input.video_file) throw invalid("Upload the clip first.");
  const data = {
    title,
    description: text(input.description, 300) || null,
    playback_url: webAddress(input.video_file, "The clip"),
    thumbnail_url: input.poster_image ? webAddress(input.poster_image, "The poster") : null,
    duration_sec: Math.max(0, whole(input.duration_sec) || 0),
  };
  const short = id
    ? await prisma.short.update({ where: { id }, data })
    : await prisma.short.create({ data: { ...data, status: "draft" } });
  saveMeta("short_meta", short.id, { linked_title_id: text(input.linked_title_id, 60) });
  audit(request, id ? "short.update" : "short.create", "shorts", { short_id: short.id, title });
  return { short: shapeShort(short, await linkedTitles([short])) };
}

const shortActions = {
  options: () => ({ statuses: SHORT_STATUSES, can_manage: true, can_publish: true }),

  async list({ status, q = "" }) {
    const needle = text(q, 100);
    const shorts = await prisma.short.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(needle ? { title: { contains: needle, mode: "insensitive" } } : {}),
      },
      orderBy: { created_at: "desc" },
    });
    const links = await linkedTitles(shorts);
    return list(shorts.map((row) => shapeShort(row, links)));
  },

  async get({ short_id }) {
    const short = await loadShort(short_id);
    return {
      short: shapeShort(short, await linkedTitles([short])),
      history: metaOf("short_meta", short.id).history || [],
    };
  },

  async titles({ q = "" }) {
    const titles = await prisma.title.findMany({
      where: { original_title: { contains: text(q, 100), mode: "insensitive" } },
      select: { id: true, original_title: true, status: true },
      orderBy: { original_title: "asc" },
      take: 8,
    });
    return { titles };
  },

  create: saveShort,
  update: saveShort,
  submit: ({ short_id, comment }, request) => setShortStatus(request, short_id, "in_review", comment),
  reject: ({ short_id, reason }, request) => setShortStatus(request, short_id, "draft", reason),
  publish: ({ short_id }, request) => setShortStatus(request, short_id, "published"),
  archive: ({ short_id }, request) => setShortStatus(request, short_id, "archived"),

  async bulk({ ids = [], status }, request) {
    for (const id of ids) await setShortStatus(request, id, status);
    return { updated: ids.length };
  },
};

const runAction = (actions) => (payload, request) => {
  const name = payload.action || "list";
  if (!Object.hasOwn(actions, name)) throw invalid(`"${name}" is not available.`);
  return actions[name](payload.input || {}, request);
};

/* ------------------------- home rows and banners ------------------------- */

function shapeRow(row, genreNames) {
  const meta = metaOf("row_meta", row.id);
  const row_type = rowTypeOf(row);
  return {
    max_items: ROW_LIMIT,
    active_from: null,
    active_to: null,
    source_ref_id: "",
    ...meta,
    id: row.id,
    name: row.title,
    row_type,
    sort_order: row.sort_order,
    is_active: row.is_active,
    source_name: row_type === "genre" ? genreNames.get(meta.source_ref_id) || "" : "",
    item_count: row.items.length,
    curated_titles: row.items.map((item) => ({ title_id: item.title_id, name: item.title?.original_title || "" })),
  };
}

/* ------------------------------ handlers ------------------------------ */

export const catalogueHandlers = {
  async titles_list({ type, search = "", status, genre_id, language, year, page, page_size = 200 }) {
    const needle = text(search, 100);
    const contains = { contains: needle, mode: "insensitive" };
    const titles = await prisma.title.findMany({
      where: {
        ...(type ? { type } : {}),
        ...(status ? { status } : {}),
        ...(genre_id ? { genres: { some: { genre_id } } } : {}),
        ...(language ? { original_language_code: language } : {}),
        ...(whole(year) ? { release_year: whole(year) } : {}),
        ...(needle
          ? { OR: [{ original_title: contains }, { slug: contains }, { localizations: { some: { title: contains } } }] }
          : {}),
      },
      include: TITLE_INCLUDE,
      orderBy: { created_at: "desc" },
    });
    return paged(titles.map(shapeTitle), { page, page_size });
  },

  async title_get({ id }) {
    const title = await loadTitle(id);
    return {
      ...shapeTitle(title),
      transitions: (TRANSITIONS[title.status] || TRANSITIONS.draft).map((to_status) => ({
        to_status,
        action: ACTION_FOR[to_status] || "edit",
        needs_future_publish_at: to_status === "scheduled",
        requires_comment: title.status === "in_review" && to_status === "draft",
      })),
      readiness: readinessOf(title),
      history: metaOf("title_meta", title.id).history || [],
      credits: titleCredits(title.id).map((row, index) => ({ ...row, person_id: row.name, sort_order: index })),
    };
  },

  async title_create({ type = "movie", original_title, release_year }, request) {
    const name = text(original_title, 200);
    if (!name) throw invalid("Give the title a name.");
    if (!["movie", "series"].includes(type)) throw invalid("Choose movie or series.");
    const title = await prisma.title.create({
      data: {
        type,
        original_title: name,
        slug: await freeSlug(prisma.title, name),
        release_year: whole(release_year),
        original_language_code: "bn",
        status: "draft",
        localizations: { create: { language_code: "en", title: name } },
      },
      include: TITLE_INCLUDE,
    });
    audit(request, "catalogue.title.create", "titles", { title_id: title.id, title: name });
    return shapeTitle(title);
  },

  async title_update(payload, request) {
    const title = await loadTitle(payload.id);
    const data = {
      ...pick(payload, ["poster_artwork_url", "hero_artwork_url", "thumbnail_artwork_url", "original_language_code"]),
      ...(text(payload.original_title) ? { original_title: text(payload.original_title, 200) } : {}),
      ...(payload.release_year !== undefined ? { release_year: whole(payload.release_year) } : {}),
      ...(payload.runtime_min !== undefined ? { runtime_min: whole(payload.runtime_min) } : {}),
      ...(payload.maturity_rating_id !== undefined ? { maturity_rating_id: payload.maturity_rating_id || null } : {}),
      ...(payload.publish_at ? { publish_at: date(payload.publish_at) } : {}),
    };
    if (payload.slug && payload.slug !== title.slug) data.slug = await freeSlug(prisma.title, payload.slug, title.id);
    // A published title with a future date waits for that date.
    if (title.status === "published" && data.publish_at > new Date()) data.status = "scheduled";
    await prisma.title.update({ where: { id: title.id }, data });
    if (payload.unpublish_at !== undefined) {
      saveMeta("title_meta", title.id, { unpublish_at: date(payload.unpublish_at)?.toISOString() || null });
    }
    audit(request, "catalogue.title.update", "titles", { title_id: title.id, title: title.original_title });
    return shapeTitle(await loadTitle(title.id));
  },

  async title_delete({ id }, request) {
    const title = await loadTitle(id);
    if (title.status === "published") throw conflict("Archive the title before you delete it.");
    await prisma.title.delete({ where: { id: title.id } });
    dropMeta("title_meta", title.id);
    audit(request, "catalogue.title.delete", "titles", { title_id: title.id, title: title.original_title });
    return { deleted: true };
  },

  title_changeStatus: (payload, request) => changeTitleStatus(request, payload),

  async titles_bulkChangeStatus({ ids = [], to_status }, request) {
    const skipped = [];
    for (const id of ids) {
      try {
        await changeTitleStatus(request, { id, to_status });
      } catch (err) {
        if (!err.status) throw err;
        skipped.push({ id, message: err.message });
      }
    }
    return { updated_count: ids.length - skipped.length, skipped };
  },

  async title_upsertLocalization({ id, language_code = "en", name, synopsis_short, synopsis_long }) {
    const title = text(name, 200);
    if (!title) throw invalid("Write the name in this language.");
    const data = {
      title,
      synopsis_short: text(synopsis_short, 400) || null,
      synopsis_long: text(synopsis_long, 4000) || null,
    };
    const row = await prisma.titleLocalization.upsert({
      where: { title_id_language_code: { title_id: id, language_code } },
      update: data,
      create: { title_id: id, language_code, ...data },
    });
    return { ...row, name: row.title };
  },

  async title_setGenres({ id, genres = [] }) {
    const title = await loadTitle(id);
    const ids = [...new Set(genres.map((row) => row.genre_id))];
    await prisma.$transaction([
      prisma.titleGenre.deleteMany({ where: { title_id: title.id } }),
      prisma.titleGenre.createMany({ data: ids.map((genre_id) => ({ title_id: title.id, genre_id })) }),
    ]);
    const primary_genre_id = genres.find((row) => row.is_primary)?.genre_id || ids[0] || null;
    saveMeta("title_meta", title.id, { primary_genre_id });
    return shapeTitle(await loadTitle(title.id));
  },

  async title_setCredits({ id, credits = [] }, request) {
    const title = await loadTitle(id);
    const rows = credits
      .map((row) => ({
        credit_role: row.credit_role,
        name: text(row.person_id, 160),
        character_name: text(row.character_name, 120),
      }))
      .filter((row) => row.name && row.credit_role);
    adminStore.set("title_credits", { ...storeMap("title_credits"), [title.id]: rows });
    audit(request, "catalogue.title.credits", "titles", { title_id: title.id, count: rows.length });
    return { count: rows.length };
  },

  /** People are simply the names already credited; a new name needs no record first. */
  async people_list({ search = "" }) {
    const titles = await prisma.title.findMany({ select: { id: true } });
    const needle = text(search, 100).toLowerCase();
    const names = new Set(titles.flatMap((row) => titleCredits(row.id).map((credit) => credit.name)));
    return list(
      [...names]
        .filter((name) => name.toLowerCase().includes(needle))
        .sort((a, b) => a.localeCompare(b))
        .map((name) => ({ id: name, name, photo_url: "" })),
    );
  },

  person_upsert({ name }) {
    const label = text(name, 160);
    if (!label) throw invalid("Write the person's name.");
    return { id: label, name: label, photo_url: "" };
  },

  async season_upsert({ id, title_id, season_number, name, synopsis }) {
    const number = whole(season_number) || 1;
    const data = {
      season_number: number,
      title: text(name, 200) || `Season ${number}`,
      synopsis: text(synopsis, 2000) || null,
    };
    const include = { episodes: true };
    return shapeSeason(
      id
        ? await prisma.season.update({ where: { id }, data, include })
        : await prisma.season.create({ data: { title_id, ...data }, include }),
    );
  },

  async season_delete({ id }, request) {
    await prisma.season.delete({ where: { id } });
    audit(request, "catalogue.season.delete", "series", { season_id: id });
    return { deleted: true };
  },

  async episodes_list({ season_id }) {
    const episodes = await prisma.episode.findMany({
      where: { season_id: String(season_id || "") },
      orderBy: { episode_number: "asc" },
    });
    return list(episodes.map(shapeEpisode));
  },

  async episode_upsert({ id, season_id, episode_number, name, synopsis, runtime_min }) {
    const title = text(name, 200);
    if (!title) throw invalid("Give the episode a name.");
    const data = {
      episode_number: whole(episode_number) || 1,
      title,
      synopsis: text(synopsis, 2000) || null,
      runtime_min: whole(runtime_min),
    };
    return shapeEpisode(
      id
        ? await prisma.episode.update({ where: { id }, data })
        : await prisma.episode.create({ data: { season_id, ...data } }),
    );
  },

  async episode_delete({ id }, request) {
    await prisma.episode.delete({ where: { id } });
    audit(request, "catalogue.episode.delete", "series", { episode_id: id });
    return { deleted: true };
  },

  async episodes_reorder({ season_id, ids = [] }) {
    const rows = await prisma.episode.findMany({ where: { season_id }, select: { id: true } });
    const known = new Set(rows.map((row) => row.id));
    if (ids.length !== known.size || ids.some((id) => !known.has(id))) {
      throw conflict("The list changed. Reload the page.");
    }
    // Numbers are unique in a season, so park them out of the way first.
    await prisma.$transaction([
      ...ids.map((id, index) => prisma.episode.update({ where: { id }, data: { episode_number: -(index + 1) } })),
      ...ids.map((id, index) => prisma.episode.update({ where: { id }, data: { episode_number: index + 1 } })),
    ]);
    return { count: ids.length };
  },

  async publishing_queue() {
    const titles = await prisma.title.findMany({
      where: { status: { in: ["in_review", "approved", "scheduled", "draft"] } },
      include: TITLE_INCLUDE,
      orderBy: { updated_at: "desc" },
    });
    return list(
      titles.map((title) => {
        const latest = metaOf("title_meta", title.id).history?.[0];
        return {
          ...pick(shapeTitle(title), ["id", "name", "original_title", "type", "status", "publish_at"]),
          submitted_by: latest?.actor_email || "",
          submitted_at: latest?.created_at || title.updated_at,
          missing: readinessOf(title).filter((row) => !row.ok).map((row) => row.key),
        };
      }),
    );
  },

  async genres_list() {
    const genres = await prisma.genre.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { titles: true } } },
    });
    return list(genres.map(({ _count, ...row }) => ({ ...row, title_count: _count.titles })));
  },

  async genre_upsert({ id, name }, request) {
    const label = text(name, 80);
    if (!label) throw invalid("Give the genre a name.");
    const genre = id
      ? await prisma.genre.update({ where: { id }, data: { name: label } })
      : await prisma.genre.create({ data: { name: label, slug: await freeSlug(prisma.genre, label) } });
    audit(request, "genre.upsert", "genres_tags", { genre_id: genre.id, name: label });
    return genre;
  },

  async genre_delete({ id }, request) {
    const used = await prisma.titleGenre.count({ where: { genre_id: id } });
    if (used) throw conflict(`This genre is still used by ${used} title(s). Remove it from them first.`);
    const genre = await prisma.genre.delete({ where: { id } });
    audit(request, "genre.delete", "genres_tags", { genre_id: id, name: genre.name });
    return { deleted: true };
  },

  languages_list: () =>
    list([
      { id: "bn", code: "bn", name: "Bengali" },
      { id: "en", code: "en", name: "English" },
      { id: "hi", code: "hi", name: "Hindi" },
    ]),

  videoAssets_list: async (payload) => list(await videoAssets(payload)),

  async videoAsset_create({ owner_type, owner_id, asset_role = "main", playback_ref }, request) {
    const playback_url = webAddress(playback_ref, "The video address");
    const isEpisode = owner_type === "episode";
    if (isEpisode && asset_role !== "main") throw invalid("An episode has only its main video.");
    const model = isEpisode ? prisma.episode : prisma.title;
    const owner = await model.findUnique({ where: { id: String(owner_id || "") } });
    if (!owner) throw missing("That title no longer exists.");
    const asset = await prisma.videoAsset.create({
      data: { playback_url, provider: playback_url.includes(".r2.dev/") ? "r2" : "external", status: "ready" },
    });
    const field = asset_role === "trailer" ? "trailer_asset_id" : "video_asset_id";
    await model.update({ where: { id: owner.id }, data: { [field]: asset.id } });
    // The audit row names the video it replaced, which stays in the table as a way back.
    audit(request, "video.attach", "video_assets", { owner_type, owner_id, asset_role, replaced: owner[field] || null });
    return { ...asset, asset_role, owner_type, owner_id };
  },

  async videoAsset_delete({ id }, request) {
    const playing = await prisma.title.findFirst({
      where: { video_asset_id: id, status: "published" },
      select: { original_title: true },
    });
    if (playing) {
      throw conflict(`"${playing.original_title}" is published with this video. Replace the video or unpublish the title first.`);
    }
    await prisma.$transaction([
      prisma.title.updateMany({ where: { video_asset_id: id }, data: { video_asset_id: null } }),
      prisma.title.updateMany({ where: { trailer_asset_id: id }, data: { trailer_asset_id: null } }),
      prisma.episode.updateMany({ where: { video_asset_id: id }, data: { video_asset_id: null } }),
      prisma.videoAsset.delete({ where: { id } }),
    ]);
    audit(request, "video.delete", "video_assets", { video_asset_id: id });
    return { deleted: true };
  },

  playback_errors_list: ({ limit = 50 }) =>
    list(
      adminStore
        .get("playback_errors")
        .slice(0, Math.min(200, Number(limit) || 50))
        .map((row) => ({ ...row, occurred_at: row.created_at })),
    ),

  live_admin: runAction(liveActions),
  live_healthCheck: ({ channel_id }) => checkChannels(channel_id),
  shorts_admin: runAction(shortActions),

  /** The most watched clips, for the dashboard. */
  async shorts_stats() {
    const shorts = await prisma.short.findMany({
      where: { views_count: { gt: 0 } },
      orderBy: { views_count: "desc" },
      take: 5,
    });
    return list(shorts.map((row) => ({ id: row.id, title: row.title, views: row.views_count, likes: row.likes_count })));
  },

  async homepageRows_list() {
    const [rows, genres] = await Promise.all([
      prisma.homepageRow.findMany({
        orderBy: { sort_order: "asc" },
        include: {
          items: { orderBy: { sort_order: "asc" }, include: { title: { select: { original_title: true } } } },
        },
      }),
      prisma.genre.findMany({ select: { id: true, name: true } }),
    ]);
    const genreNames = new Map(genres.map((row) => [row.id, row.name]));
    return list(rows.map((row) => shapeRow(row, genreNames)));
  },

  async homepageRow_upsert(payload, request) {
    const { id, row_type = "curated", is_active = true } = payload;
    const title = text(payload.name, 120);
    if (!title) throw invalid("Give the row a name.");
    if (!ROW_TYPES.includes(row_type)) throw invalid("Choose a row type from the list.");
    if (row_type === "genre" && !payload.source_ref_id) throw invalid("Choose the genre this row shows.");
    const data = { title, row_type, is_active: Boolean(is_active) };
    const last = id ? null : await prisma.homepageRow.aggregate({ _max: { sort_order: true } });
    const row = id
      ? await prisma.homepageRow.update({ where: { id }, data })
      : await prisma.homepageRow.create({ data: { ...data, sort_order: (last._max.sort_order || 0) + 1 } });
    saveMeta("row_meta", row.id, pick(payload, ["source_ref_id", "max_items", "active_from", "active_to"]));
    audit(request, id ? "homepage_row.update" : "homepage_row.create", "homepage_rows", { row_id: row.id, name: title });
    return { ...row, name: row.title };
  },

  async homepageRow_delete({ id }, request) {
    const row = await prisma.homepageRow.delete({ where: { id } });
    dropMeta("row_meta", id);
    audit(request, "homepage_row.delete", "homepage_rows", { row_id: id, name: row.title });
    return { deleted: true };
  },

  async homepageRows_reorder({ ids = [] }) {
    await prisma.$transaction(
      ids.map((id, index) => prisma.homepageRow.update({ where: { id }, data: { sort_order: index + 1 } })),
    );
    return { count: ids.length };
  },

  async homepageRow_setItems({ row_id, title_ids = [] }) {
    const ids = [...new Set(title_ids)];
    await prisma.$transaction([
      prisma.homepageRowItem.deleteMany({ where: { row_id } }),
      prisma.homepageRowItem.createMany({
        data: ids.map((title_id, index) => ({ row_id, title_id, sort_order: index })),
      }),
    ]);
    return { count: ids.length };
  },

  /** What a signed-out visitor sees on the home page right now. */
  async homepage_preview() {
    const { banners, rows } = await homeFeed({});
    return { banners, rows };
  },

  async banners_list() {
    const banners = adminStore.get("banners");
    const titles = await prisma.title.findMany({
      where: { id: { in: banners.map((row) => row.title_id) } },
      select: { id: true, original_title: true, hero_artwork_url: true },
    });
    const byId = new Map(titles.map((row) => [row.id, row]));
    return list(
      banners.map((row) => ({
        ...row,
        title_name: byId.get(row.title_id)?.original_title || "",
        effective_image_url: row.image_url || byId.get(row.title_id)?.hero_artwork_url || "",
      })),
    );
  },

  async banner_upsert(payload, request) {
    const title = await prisma.title.findUnique({ where: { id: String(payload.title_id || "") } });
    if (!title) throw invalid("Choose the title this banner opens.");
    const banner = {
      id: payload.id || crypto.randomUUID(),
      title_id: title.id,
      headline: text(payload.headline, 160) || title.original_title,
      subheadline: text(payload.subheadline, 300),
      image_url: payload.image_url ? webAddress(payload.image_url, "The image") : "",
      mobile_image_url: payload.mobile_image_url ? webAddress(payload.mobile_image_url, "The mobile image") : "",
      active_from: date(payload.active_from)?.toISOString() || null,
      active_to: date(payload.active_to)?.toISOString() || null,
      is_active: payload.is_active !== false,
    };
    const rows = adminStore.get("banners");
    const exists = rows.some((row) => row.id === banner.id);
    adminStore.set("banners", exists ? rows.map((row) => (row.id === banner.id ? banner : row)) : [...rows, banner]);
    audit(request, exists ? "banner.update" : "banner.create", "banners", { banner_id: banner.id, headline: banner.headline });
    return banner;
  },

  banner_delete({ id }, request) {
    adminStore.set(
      "banners",
      adminStore.get("banners").filter((row) => row.id !== id),
    );
    audit(request, "banner.delete", "banners", { banner_id: id });
    return { deleted: true };
  },

  banners_reorder({ ids = [] }) {
    const rank = new Map(ids.map((id, index) => [id, index]));
    const rows = adminStore.get("banners");
    adminStore.set(
      "banners",
      [...rows].sort((a, b) => (rank.get(a.id) ?? rows.length) - (rank.get(b.id) ?? rows.length)),
    );
    return { count: ids.length };
  },
};
