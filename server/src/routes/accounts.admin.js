import crypto from "crypto";
import { prisma } from "../lib/prisma.js";
import { adminStore } from "../lib/adminStore.js";
import { isAuthorizedSuperAdmin, isSuperAdminEmail, revokeSessions } from "../lib/auth.js";
import { healthOf } from "../lib/liveHealth.js";
import { conflict, date, invalid, list, missing, paged, slugify, text, whole } from "../lib/handlers.js";
import { metaOf, saveMeta, storeMap } from "../lib/storeMeta.js";
import { countingSince, dayKey, rankViews, viewDays } from "../lib/viewStats.js";
import { activePlaybackSessions, endPlaybackSession } from "./viewer.functions.js";
import { openTicketCount } from "./support.functions.js";

/**
 * Admin: dashboard, viewer accounts, privacy and film requests, help articles,
 * settings, audit log and exports. Also the viewer's side of the requests and
 * consents, which share the same records.
 */

const DAY = 24 * 60 * 60 * 1000;
const DATA_REQUEST_DAYS = 30;

const audit = (request, action, entity, details) =>
  adminStore.addAudit(request.user?.email, action, entity, details);
const now = () => new Date().toISOString();
const hours = (seconds) => Math.round((seconds / 3600) * 10) / 10;

/** Replaces or adds one row of a stored list. */
function putRow(name, row, { first = false } = {}) {
  const rows = adminStore.get(name);
  const exists = rows.some((item) => item.id === row.id);
  const next = exists ? rows.map((item) => (item.id === row.id ? row : item)) : first ? [row, ...rows] : [...rows, row];
  adminStore.set(name, next);
  return row;
}

function storedRow(name, id, label) {
  const row = adminStore.get(name).find((item) => item.id === id);
  if (!row) throw missing(`That ${label} no longer exists.`);
  return row;
}

/* ----------------------------- accounts ----------------------------- */

const ACCOUNT_INCLUDE = {
  users: { orderBy: { created_at: "asc" } },
  profiles: { where: { is_archived: false }, orderBy: { created_at: "asc" } },
};

const primaryProfile = (account) => account.profiles.find((row) => row.is_primary) || account.profiles[0];

const ownerOf = (account) =>
  account.users.find((row) => row.id === account.owner_user_id) || account.users[0] || null;

function shapeSubscriber(account) {
  const owner = ownerOf(account);
  return {
    id: account.id,
    account_id: account.id,
    name: primaryProfile(account)?.name || "",
    email: owner?.email || "",
    country: account.country,
    account_status: account.status,
    created_date: account.created_at,
    last_sign_in: owner?.last_login_at || null,
  };
}

async function findSubscribers({ search = "", account_status, created_from, created_to, account_ids }) {
  const needle = text(search, 100).toLowerCase();
  const from = date(created_from);
  const to = created_to ? new Date(date(created_to).getTime() + DAY) : null;
  const accounts = await prisma.account.findMany({
    where: {
      ...(account_status ? { status: account_status } : {}),
      ...(account_ids?.length ? { id: { in: account_ids } } : {}),
      ...(from || to ? { created_at: { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) } } : {}),
    },
    include: ACCOUNT_INCLUDE,
    orderBy: { created_at: "desc" },
  });
  return accounts
    .map(shapeSubscriber)
    .filter((row) => !needle || [row.name, row.email].some((value) => value.toLowerCase().includes(needle)));
}

async function loadAccount(id) {
  const account = await prisma.account.findUnique({ where: { id: String(id || "") }, include: ACCOUNT_INCLUDE });
  if (!account) throw missing("That account no longer exists.");
  return account;
}

const streamRow = (session, names) => ({
  id: session.id,
  session_id: session.id,
  title_name: session.title_name,
  profile_name: names.get(session.profile_id) || "",
  started_at: session.started_at,
  last_heartbeat_at: new Date(session.seen_at).toISOString(),
});

/* ------------------------------ requests ------------------------------ */

/** Older rows say "pending" and carry no due date. */
const shapeDataRequest = (row) => ({
  ...row,
  status: row.status === "pending" ? "open" : row.status,
  created_date: row.created_at,
  due_at: row.due_at || new Date(new Date(row.created_at).getTime() + DATA_REQUEST_DAYS * DAY).toISOString(),
});

const DATA_REQUEST_STATUSES = ["open", "in_progress", "completed", "rejected"];
const OPEN_REQUESTS = new Set(["open", "in_progress"]);

const REQUEST_STATUSES = ["new", "under_review", "planned", "added", "declined"];
const normalName = (value) => text(value, 200).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

function shapeFilmRequest(row, titles = new Map()) {
  const linked = titles.get(row.linked_title_id);
  return {
    id: row.id,
    requested_title: row.requested_title || row.title || "",
    content_type: row.content_type || row.requested_type || "unknown",
    year: row.year || null,
    note: row.note || row.notes || "",
    admin_note: row.admin_note || "",
    vote_count: row.voters?.length || row.votes_count || 1,
    status: REQUEST_STATUSES.includes(row.status) ? row.status : "new",
    linked_title_id: linked?.id || "",
    linked_title_name: linked?.original_title || "",
    linked_title_published: linked?.status === "published",
    created_date: row.created_at,
  };
}

async function shapeFilmRequests(rows) {
  const ids = rows.map((row) => row.linked_title_id).filter(Boolean);
  const titles = ids.length
    ? await prisma.title.findMany({
        where: { id: { in: ids } },
        select: { id: true, original_title: true, status: true },
      })
    : [];
  const byId = new Map(titles.map((row) => [row.id, row]));
  return rows.map((row) => shapeFilmRequest(row, byId));
}

const filmRequestActions = {
  async list({ status, search = "" }) {
    const needle = normalName(search);
    const rows = await shapeFilmRequests(adminStore.get("content_requests"));
    return list(
      rows
        .filter((row) => (!status || row.status === status) && normalName(row.requested_title).includes(needle))
        .sort((a, b) => b.vote_count - a.vote_count),
    );
  },

  async update({ id, status, admin_note, linked_title_id, merge_into_id }, request) {
    const row = storedRow("content_requests", id, "request");
    if (merge_into_id) {
      const target = storedRow("content_requests", merge_into_id, "request");
      if (target.id === row.id) throw invalid("Choose a different request to merge into.");
      const voters = [...new Set([...(target.voters || []), ...(row.voters || [])])];
      putRow("content_requests", { ...target, voters });
      adminStore.set(
        "content_requests",
        adminStore.get("content_requests").filter((item) => item.id !== row.id),
      );
      audit(request, "content_request.merge", "content_requests", { request_id: id, merge_into_id });
      return shapeFilmRequest(target);
    }
    if (status && !REQUEST_STATUSES.includes(status)) throw invalid("That status is not available.");
    const next = putRow("content_requests", {
      ...row,
      ...(status ? { status } : {}),
      ...(admin_note !== undefined ? { admin_note: text(admin_note, 1000) } : {}),
      ...(linked_title_id !== undefined ? { linked_title_id } : {}),
    });
    audit(request, "content_request.update", "content_requests", { request_id: id, status: next.status });
    return shapeFilmRequest(next);
  },
};

/* -------------------------------- help -------------------------------- */

const ARTICLE_STATUSES = ["draft", "published", "archived"];

const shapeArticle = (row) => ({
  ...row,
  status: row.status || (row.is_published ? "published" : "draft"),
  published_at: row.is_published ? row.published_at || row.updated_at : null,
  helpful_yes: row.helpful_votes || 0,
  helpful_no: row.unhelpful_votes || 0,
});

/** The wanted slug, numbered when another row of the list has it. */
function freeStoreSlug(name, wanted, ownId) {
  const base = slugify(wanted) || crypto.randomUUID().slice(0, 8);
  const taken = new Set(adminStore.get(name).filter((row) => row.id !== ownId).map((row) => row.slug));
  for (let n = 1; ; n += 1) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!taken.has(slug)) return slug;
  }
}

const publishFields = (status, row = {}) => ({
  status,
  is_published: status === "published",
  published_at: status === "published" ? row.published_at || now() : row.published_at || null,
});

const helpActions = {
  list: () =>
    list(adminStore.get("help_articles").map(shapeArticle), {
      categories: adminStore
        .get("help_categories")
        .map((row) => ({ ...row, is_active: row.is_published !== false }))
        .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)),
    }),

  upsert(payload, request) {
    const title = text(payload.title, 200);
    const body = text(payload.body, 50000);
    if (!title || !body) throw invalid("Write a title and a body.");
    if (!adminStore.get("help_categories").some((row) => row.id === payload.category_id)) {
      throw invalid("Choose a category.");
    }
    const old = payload.id ? shapeArticle(storedRow("help_articles", payload.id, "article")) : { status: "draft" };
    const status = ARTICLE_STATUSES.includes(payload.status) ? payload.status : old.status;
    const { helpful_yes: _yes, helpful_no: _no, ...kept } = old;
    const id = old.id || crypto.randomUUID();
    const article = putRow("help_articles", {
      helpful_votes: 0,
      ...kept,
      id,
      title,
      body,
      category_id: payload.category_id,
      summary: text(payload.summary, 400),
      slug: freeStoreSlug("help_articles", payload.slug || title, id),
      keywords: (Array.isArray(payload.keywords) ? payload.keywords : []).slice(0, 20).map((word) => text(word, 60)),
      ...publishFields(status, old),
      updated_at: now(),
    });
    audit(request, "help_article.save", "help_articles", { article_id: id, title, status });
    return shapeArticle(article);
  },

  status({ id, status }, request) {
    if (!ARTICLE_STATUSES.includes(status)) throw invalid("That status is not available.");
    const row = storedRow("help_articles", id, "article");
    const article = putRow("help_articles", { ...row, ...publishFields(status, row), updated_at: now() });
    audit(request, `help_article.${status}`, "help_articles", { article_id: id, title: row.title });
    return shapeArticle(article);
  },

  category_upsert(payload, request) {
    const name = text(payload.name, 120);
    if (!name) throw invalid("Give the category a name.");
    const old = payload.id ? storedRow("help_categories", payload.id, "category") : { id: crypto.randomUUID() };
    const category = putRow("help_categories", {
      ...old,
      name,
      slug: freeStoreSlug("help_categories", payload.slug || old.slug || name, old.id),
      description: text(payload.description ?? old.description, 400),
      sort_order: whole(payload.sort_order) ?? old.sort_order ?? 0,
      is_published: payload.is_active !== false,
    });
    audit(request, "help_category.save", "help_articles", { category_id: category.id, name });
    return category;
  },
};

const cannedActions = {
  list: () => list(adminStore.get("canned_replies")),

  upsert(payload, request) {
    const title = text(payload.title, 120);
    const body = text(payload.body, 5000);
    if (!title || !body) throw invalid("Write a name and a reply.");
    const row = putRow("canned_replies", {
      id: payload.id || crypto.randomUUID(),
      title,
      body,
      category: text(payload.category, 40) || "other",
      is_active: payload.is_active !== false,
    });
    audit(request, "canned_reply.save", "canned_replies", { reply_id: row.id, title });
    return row;
  },

  deactivate({ id }, request) {
    const row = putRow("canned_replies", { ...storedRow("canned_replies", id, "reply"), is_active: false });
    audit(request, "canned_reply.deactivate", "canned_replies", { reply_id: id, title: row.title });
    return row;
  },
};

const byAction = (actions) => (payload, request) => {
  const name = payload.action || "list";
  if (!Object.hasOwn(actions, name)) throw invalid(`"${name}" is not available.`);
  return actions[name](payload, request);
};

/* ------------------------------ consents ------------------------------ */

const CONSENT_TYPES = ["terms", "privacy", "marketing_email", "marketing_sms"];

/** Keeps what was ticked on the sign-up form; a later choice is never overwritten. */
export function recordSignupConsents(userId, consents) {
  if (!consents || metaOf("consents", userId).terms) return;
  const updated_at = now();
  saveMeta(
    "consents",
    userId,
    Object.fromEntries(CONSENT_TYPES.map((type) => [type, { is_granted: consents[type] === true, updated_at }])),
  );
}

/* ------------------------------- exports ------------------------------- */

/** One CSV cell. A leading = + - @ would run as a formula in a spreadsheet. */
function csvCell(value) {
  let cell = value === null || value === undefined ? "" : value instanceof Date ? value.toISOString() : String(value);
  if (/^[=+\-@\t\r]/.test(cell) && Number.isNaN(Number(cell))) cell = `'${cell}`;
  return /[",\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell;
}

/** entity → { columns, rows } */
const EXPORTS = {
  async subscribers(filters) {
    const rows = await findSubscribers(filters);
    return {
      columns: ["account_id", "name", "email", "country", "account_status", "created_date", "last_sign_in"],
      rows,
    };
  },

  async titles() {
    const rows = await prisma.title.findMany({ orderBy: { original_title: "asc" } });
    return {
      columns: [
        "id",
        "original_title",
        "slug",
        "type",
        "status",
        "release_year",
        "runtime_min",
        "maturity_rating_id",
        "publish_at",
      ],
      rows,
    };
  },

  async title_stats() {
    const days = viewDays(30);
    const titles = await prisma.title.findMany({ select: { id: true, original_title: true } });
    const views = new Map(rankViews(days, "titles").map((row) => [row.id, row]));
    return {
      columns: ["title", "plays_30d", "watch_hours_30d"],
      rows: titles
        .map((row) => ({
          title: row.original_title,
          plays_30d: views.get(row.id)?.plays || 0,
          watch_hours_30d: hours(views.get(row.id)?.seconds || 0),
        }))
        .sort((a, b) => b.plays_30d - a.plays_30d),
    };
  },

  support_tickets: () => ({
    columns: ["ticket_number", "subject", "category", "status", "priority", "contact_email", "created_at", "resolved_at"],
    rows: adminStore.get("support_tickets"),
  }),

  data_requests: () => ({
    columns: ["id", "user_email", "request_type", "status", "created_date", "due_at", "completed_at"],
    rows: adminStore.get("data_requests").map(shapeDataRequest),
  }),
};

/* ------------------------------- settings ------------------------------- */

const isSecret = (key) => /secret|password|token|api_key|private/i.test(key);
const HIDDEN = "••••••••";

const shapeSetting = (row) => ({
  ...row,
  value: isSecret(row.key) && row.value ? HIDDEN : row.value,
  is_public: row.is_public && !isSecret(row.key),
  updated_date: row.updated_at,
});

/* ------------------------------- handlers ------------------------------- */

export const accountHandlers = {
  async dashboard_summary({ days = 30 }) {
    const range = [7, 30, 90].includes(Number(days)) ? Number(days) : 30;
    const period = viewDays(range);
    const since = new Date(`${period[0].day}T00:00:00.000Z`);
    const [viewers, joined, published, inReview, titles, channels] = await Promise.all([
      prisma.account.count(),
      prisma.account.findMany({ where: { created_at: { gte: since } }, select: { created_at: true } }),
      prisma.title.count({ where: { status: "published" } }),
      prisma.title.count({ where: { status: "in_review" } }),
      prisma.title.findMany({ select: { id: true, original_title: true } }),
      prisma.liveChannel.findMany({ select: { id: true, name: true, is_active: true } }),
    ]);
    const titleNames = new Map(titles.map((row) => [row.id, row.original_title]));
    const channelNames = new Map(channels.map((row) => [row.id, row.name]));
    // A plain count, not Map.groupBy: the server may run a Node version without it.
    const joinedByDay = new Map();
    for (const row of joined) joinedByDay.set(dayKey(row.created_at), (joinedByDay.get(dayKey(row.created_at)) || 0) + 1);
    const today = period.at(-1);
    const active = channels.filter((row) => row.is_active);
    const sum = (key) => period.reduce((total, row) => total + row[key], 0);
    const top = (group, names) =>
      rankViews(period, group)
        .filter((row) => names.has(row.id))
        .slice(0, 10)
        .map((row) => ({ id: row.id, name: names.get(row.id), plays: row.plays, hours: hours(row.seconds) }));
    const yesterday = Date.now() - DAY;

    return {
      days: range,
      counting_since: countingSince(),
      kpis: {
        watching_now: activePlaybackSessions().length,
        plays_today: today.plays + today.live_plays,
        plays: sum("plays") + sum("live_plays"),
        watch_hours: hours(sum("seconds") + sum("live_seconds")),
        registered: viewers,
        new_viewers: joined.length,
        published_titles: published,
        live_channels: active.length,
      },
      series: {
        plays: period.map((row) => ({ day: row.day, value: row.plays + row.live_plays })),
        new_viewers: period.map((row) => ({ day: row.day, value: joinedByDay.get(row.day) || 0 })),
      },
      top_titles: top("titles", titleNames),
      top_channels: top("channels", channelNames),
      alerts: {
        open_tickets: openTicketCount(),
        data_requests_due: adminStore
          .get("data_requests")
          .map(shapeDataRequest)
          .filter((row) => OPEN_REQUESTS.has(row.status)).length,
        playback_errors: adminStore
          .get("playback_errors")
          .filter((row) => new Date(row.created_at).getTime() > yesterday).length,
        live_down: active.filter((row) => healthOf(row.id).checks[0]?.result === "down").length,
        in_review: inReview,
      },
    };
  },

  subscribers_list: async (filters) => paged(await findSubscribers(filters), filters),

  async subscriber_get({ account_id }) {
    const account = await loadAccount(account_id);
    const owner = ownerOf(account);
    const since = new Date(Date.now() - 30 * DAY);
    const progress = await prisma.playbackProgress.findMany({
      where: { profile: { account_id: account.id } },
      include: { title: { select: { original_title: true } } },
      orderBy: { updated_at: "desc" },
    });
    const watched = new Map();
    for (const row of progress) {
      const entry = watched.get(row.title_id) || {
        title_id: row.title_id,
        name: row.title.original_title,
        minutes: 0,
        last_watched_at: row.updated_at,
      };
      entry.minutes += Math.round(row.position_sec / 60);
      watched.set(row.title_id, entry);
    }
    const titles = [...watched.values()];
    return {
      account: {
        id: account.id,
        status: account.status,
        country: account.country,
        created_date: account.created_at,
      },
      user: {
        id: owner?.id || "",
        name: primaryProfile(account)?.name || "",
        email: owner?.email || "",
        last_sign_in: owner?.last_login_at || null,
      },
      profiles: account.profiles.map(({ pin_hash, ...row }) => ({
        ...row,
        pin_set: Boolean(pin_hash),
        created_date: row.created_at,
      })),
      activity: {
        titles_30d: titles.filter((row) => row.last_watched_at >= since).length,
        watch_hours: hours(titles.reduce((total, row) => total + row.minutes * 60, 0)),
        last_watched_at: titles[0]?.last_watched_at || null,
        titles: titles.slice(0, 20),
      },
      notes: (storeMap("account_notes")[account.id] || []).map((row) => ({
        ...row,
        author_name: row.author,
        created_date: row.created_at,
      })),
      data_requests: adminStore
        .get("data_requests")
        .filter((row) => account.users.some((user) => user.email === row.user_email))
        .map(shapeDataRequest),
    };
  },

  async subscriber_action({ account_id, action, reason }, request) {
    const account = await loadAccount(account_id);
    const userIds = account.users.map((row) => row.id);
    if (action === "suspend") {
      if (userIds.includes(request.user.id)) throw conflict("You cannot suspend your own account.");
      for (const user of account.users) {
        if (isSuperAdminEmail(user.email) || (await isAuthorizedSuperAdmin(user))) {
          throw conflict("This is an admin account. Remove the admin role on the Users page first.");
        }
      }
      await prisma.$transaction([
        prisma.account.update({ where: { id: account.id }, data: { status: "suspended" } }),
        prisma.user.updateMany({ where: { id: { in: userIds }, status: "active" }, data: { status: "suspended" } }),
      ]);
      userIds.forEach(revokeSessions);
    } else if (action === "reactivate") {
      await prisma.$transaction([
        prisma.account.update({ where: { id: account.id }, data: { status: "active" } }),
        prisma.user.updateMany({ where: { id: { in: userIds }, status: "suspended" }, data: { status: "active" } }),
      ]);
    } else if (action === "sign_out_all") {
      userIds.forEach(revokeSessions);
    } else {
      throw invalid("That action is not available.");
    }
    audit(request, `subscriber.${action}`, "subscribers", { account_id: account.id, reason: text(reason, 400) });
    return { account_id: account.id, action };
  },

  accountNote_add({ account_id, body }, request) {
    const note = {
      id: crypto.randomUUID(),
      account_id,
      body: text(body, 2000),
      author: request.user.email,
      created_at: now(),
    };
    if (!note.body) throw invalid("Write the note first.");
    const notes = storeMap("account_notes");
    adminStore.set("account_notes", { ...notes, [account_id]: [note, ...(notes[account_id] || [])] });
    audit(request, "subscriber.add_note", "subscribers", { account_id });
    return note;
  },

  async admin_accountLookup({ email }) {
    const address = text(email, 200).toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email: address },
      include: { account: { include: { profiles: { orderBy: { created_at: "asc" } } } } },
    });
    if (!user) throw missing(`No account uses ${address}.`);
    return {
      user: { id: user.id, email: user.email, status: user.status },
      account: user.account ? { id: user.account.id, status: user.account.status } : null,
      profiles: (user.account?.profiles || []).map((row) => ({
        id: row.id,
        name: row.name,
        is_kids: row.is_kids,
        pin_set: Boolean(row.pin_hash),
        deleted_at: row.is_archived ? row.updated_at : null,
      })),
    };
  },

  async admin_streams_list({ account_id }) {
    const sessions = activePlaybackSessions();
    const profiles = await prisma.profile.findMany({
      where: { account_id: String(account_id || "") },
      select: { id: true, name: true },
    });
    const names = new Map(profiles.map((row) => [row.id, row.name]));
    return list(
      sessions
        .filter((row) => row.account_id === account_id || names.has(row.profile_id))
        .map((row) => streamRow(row, names)),
    );
  },

  admin_stream_end({ session_id }, request) {
    endPlaybackSession(session_id);
    audit(request, "stream.end", "profiles_devices", { session_id });
    return { session_id, ended: true };
  },

  devices_signOutAll(_payload, request) {
    revokeSessions(request.user.id);
    return { signed_out: true };
  },

  avatars_list: ({ kids_only }) =>
    list(shapeAvatars().filter((row) => row.is_active && (!kids_only || row.is_kids_safe))),

  admin_avatars_list: () => list(shapeAvatars()),

  admin_avatar_upsert(payload, request) {
    const name = text(payload.name, 60);
    const url = text(payload.image_url, 2000);
    if (!name || !url) throw invalid("Add a name and an image.");
    const avatar = putRow("avatars", {
      id: payload.id || crypto.randomUUID(),
      name,
      url,
      is_kids: payload.is_kids_safe === true,
      is_active: payload.is_active !== false,
      sort_order: whole(payload.sort_order) || 0,
    });
    audit(request, "avatar.save", "profiles_devices", { avatar_id: avatar.id, name });
    return avatar;
  },

  admin_dataRequests_list: ({ status }) =>
    list(
      adminStore
        .get("data_requests")
        .map(shapeDataRequest)
        .filter((row) => !status || row.status === status),
    ),

  dataRequests_listMine: (_payload, request) =>
    list(
      adminStore
        .get("data_requests")
        .filter((row) => row.user_email === request.user.email)
        .map(shapeDataRequest)
        .map(({ note: _note, handled_by: _by, ...row }) => row),
    ),

  async dataRequest_create({ request_type, details }, request) {
    if (!["access", "correction", "deletion"].includes(request_type)) throw invalid("Choose what you need.");
    const mine = adminStore.get("data_requests").map(shapeDataRequest);
    if (
      mine.some(
        (row) =>
          row.user_email === request.user.email && row.request_type === request_type && OPEN_REQUESTS.has(row.status),
      )
    ) {
      throw conflict("You already have an open request of this kind.");
    }
    const user = await prisma.user.findUnique({ where: { id: request.user.id }, select: { account_id: true } });
    const row = {
      id: crypto.randomUUID(),
      account_id: user?.account_id || null,
      user_email: request.user.email,
      request_type,
      details: text(details, 2000),
      status: "open",
      handled_by: null,
      created_at: now(),
      due_at: new Date(Date.now() + DATA_REQUEST_DAYS * DAY).toISOString(),
    };
    return shapeDataRequest(putRow("data_requests", row, { first: true }));
  },

  admin_dataRequest_update({ id, status, note }, request) {
    if (status && !DATA_REQUEST_STATUSES.includes(status)) throw invalid("That status is not available.");
    const row = storedRow("data_requests", id, "request");
    const next = putRow("data_requests", {
      ...row,
      ...(status ? { status } : {}),
      ...(note !== undefined ? { note: text(note, 2000) } : {}),
      handled_by: request.user.email,
      completed_at: status === "completed" ? now() : row.completed_at || null,
    });
    audit(request, "data_request.update", "data_requests", { request_id: id, status: next.status });
    return shapeDataRequest(next);
  },

  contentRequests_admin: byAction(filmRequestActions),

  /** The viewer's own requests; asking for the same film again adds a vote. */
  async content_requests(payload, request) {
    const userId = request.user.id;
    const rows = adminStore.get("content_requests");
    if (payload.action !== "create") {
      return list(await shapeFilmRequests(rows.filter((row) => row.voters?.includes(userId))));
    }
    const requested_title = text(payload.requested_title, 200);
    const key = normalName(requested_title);
    if (!key) throw invalid("Write the name of the film.");
    const same = rows.find((row) => normalName(row.requested_title || row.title) === key);
    if (same?.voters?.includes(userId)) return { ...shapeFilmRequest(same), already_voted: true };
    if (same) {
      const voters = [...(same.voters || []), userId];
      return { ...shapeFilmRequest(putRow("content_requests", { ...same, voters })), deduped: true };
    }
    const row = {
      id: crypto.randomUUID(),
      requested_title,
      content_type: ["movie", "series"].includes(payload.content_type) ? payload.content_type : "unknown",
      year: whole(payload.year),
      note: text(payload.note, 1000),
      status: "new",
      voters: [userId],
      created_at: now(),
    };
    return shapeFilmRequest(putRow("content_requests", row, { first: true }));
  },

  help_admin: byAction(helpActions),
  support_cannedReplies: byAction(cannedActions),

  help_vote({ slug, vote }) {
    const article = adminStore.get("help_articles").find((row) => row.slug === slug && row.is_published);
    if (!article) throw missing("That article does not exist.");
    const field = vote === "no" ? "unhelpful_votes" : "helpful_votes";
    putRow("help_articles", { ...article, [field]: (article[field] || 0) + 1 });
    return { ok: true };
  },

  admin_legal_list: () =>
    list(adminStore.get("legal_documents").map((row) => ({ ...row, updated_date: row.updated_at || row.published_at }))),

  admin_legal_upsert(payload, request) {
    const body = text(payload.body, 200000);
    const version = text(payload.version, 40);
    if (!body || !version) throw invalid("Add the version and the text.");
    const old = payload.id ? storedRow("legal_documents", payload.id, "document") : null;
    if (old?.is_published) throw conflict("A published document cannot be changed. Create a new version.");
    const doc = putRow("legal_documents", {
      id: old?.id || crypto.randomUUID(),
      doc_type: old?.doc_type || text(payload.doc_type, 40),
      market: old?.market || text(payload.market, 20) || "GLOBAL",
      language_code: old?.language_code || "en",
      title: old?.title || "",
      version,
      body,
      is_published: false,
      published_at: null,
      updated_at: now(),
    });
    audit(request, "legal.save", "settings", { document_id: doc.id, doc_type: doc.doc_type, version });
    return doc;
  },

  /** Publishing a version takes the one before it offline; it stays in the list. */
  admin_legal_publish({ id }, request) {
    const doc = storedRow("legal_documents", id, "document");
    const published_at = now();
    adminStore.set(
      "legal_documents",
      adminStore.get("legal_documents").map((row) => {
        if (row.id === id) return { ...row, is_published: true, published_at, updated_at: published_at };
        const replaced =
          row.doc_type === doc.doc_type && row.market === doc.market && row.language_code === doc.language_code;
        return replaced ? { ...row, is_published: false } : row;
      }),
    );
    audit(request, "legal.publish", "settings", { document_id: id, doc_type: doc.doc_type, version: doc.version });
    return { ...doc, is_published: true, published_at };
  },

  consent_listMine: (_payload, request) =>
    list(
      Object.entries(metaOf("consents", request.user.id)).map(([consent_type, row]) => ({
        consent_type,
        ...row,
      })),
    ),

  consent_update({ consent_type, is_granted }, request) {
    if (!CONSENT_TYPES.includes(consent_type)) {
      throw invalid("That choice is not available.");
    }
    const row = { is_granted: is_granted === true, updated_at: now() };
    saveMeta("consents", request.user.id, { [consent_type]: row });
    return { consent_type, ...row };
  },

  async settings_list() {
    const rows = await prisma.systemSetting.findMany({ orderBy: { key: "asc" } });
    return list(rows.map(shapeSetting));
  },

  async settings_upsert({ key, value, value_type = "string", description, is_public }, request) {
    const name = text(key, 120);
    if (!/^[a-z0-9_.-]+$/i.test(name)) throw invalid("Use only letters, numbers, dots and dashes in the key.");
    // The list never shows a secret, so saving the dots back means "unchanged".
    const unchanged = isSecret(name) && value === HIDDEN;
    const data = {
      value_type,
      description: text(description, 400) || null,
      is_public: is_public === true && !isSecret(name),
      ...(unchanged ? {} : { value: typeof value === "object" ? JSON.stringify(value) : String(value ?? "") }),
    };
    const row = await prisma.systemSetting.upsert({
      where: { key: name },
      update: data,
      create: { key: name, value: "", ...data },
    });
    audit(request, "setting.update", "settings", { key: name, ...(isSecret(name) ? {} : { value: data.value }) });
    return shapeSetting(row);
  },

  audit_list({ actor_user_id = "", entity_type = "", action = "", from, to, page, page_size = 100 }) {
    const start = date(from);
    const end = date(to);
    const has = (value, needle) => String(value || "").toLowerCase().includes(text(needle, 100).toLowerCase());
    const rows = adminStore.get("audit_log").map((row) => {
      let details = row.details;
      try {
        details = typeof details === "string" ? JSON.parse(details) : details;
      } catch {
        details = { note: row.details };
      }
      const idKey = Object.keys(details || {}).find((key) => /^id$|_id$/.test(key));
      return {
        id: row.id,
        occurred_at: row.created_at,
        action: row.action,
        entity_type: row.module,
        entity_id: idKey ? String(details[idKey] || "") : "",
        actor_user_id: row.actor_email,
        actor_role: row.actor_email === "scheduler" ? "system" : "super_admin",
        before: null,
        after: details || null,
      };
    });
    return paged(
      rows.filter(
        (row) =>
          has(row.actor_user_id, actor_user_id) &&
          has(row.entity_type, entity_type) &&
          has(row.action, action) &&
          (!start || new Date(row.occurred_at) >= start) &&
          (!end || new Date(row.occurred_at) <= end),
      ),
      { page, page_size },
    );
  },

  exports_list: (payload) => paged(adminStore.get("exports"), payload),

  async export_create({ entity_name, filters = {} }, request) {
    if (!Object.hasOwn(EXPORTS, entity_name)) throw invalid("Choose what to export.");
    const { columns, rows } = await EXPORTS[entity_name](filters);
    const csv = [columns, ...rows.map((row) => columns.map((key) => row[key]))]
      .map((cells) => cells.map(csvCell).join(","))
      .join("\r\n");
    const entry = {
      id: crypto.randomUUID(),
      entity_name,
      filters,
      row_count: rows.length,
      status: "completed",
      requester_email: request.user.email,
      created_date: now(),
    };
    adminStore.set("exports", [entry, ...adminStore.get("exports")].slice(0, 200));
    audit(request, "export.create", "exports", { entity_name, row_count: rows.length });
    return { filename: `amaarami_${entity_name}_${dayKey()}.csv`, csv, row_count: rows.length };
  },
};

function shapeAvatars() {
  return adminStore
    .get("avatars")
    .map((row) => ({
      ...row,
      image_url: row.image_url || row.url || "",
      is_kids_safe: row.is_kids === true,
      is_active: row.is_active !== false,
      sort_order: row.sort_order || 0,
    }))
    .sort((a, b) => a.sort_order - b.sort_order);
}
