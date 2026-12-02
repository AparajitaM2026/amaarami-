import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authenticate, failureResponse, forbidden, notFound, readBody, validation } from "../../shared/accounts.ts";
import { can, isOwner, permissionsForUser } from "../../shared/authz.ts";
import { parseGuideFile, validateGuideRows, zonedToUtc } from "../../shared/epg.ts";
import { num } from "../../shared/playback.ts";
import {
  LIVE_CATEGORIES,
  LIVE_STATUSES,
  activationChecklist,
  assertActivatable,
  channelView,
  classifyHealth,
  contractState,
  createLiveRepository,
  isHttpsHlsUrl,
  normalizeTokenConfig,
  probeManifest,
  slugify,
} from "../../shared/live.ts";

/**
 * live_admin — the whole back office for Live channels.
 *
 * One function, one permission check per action:
 *   view    → options, list, get, epg_list
 *   create  → upsert (new channel)
 *   edit    → upsert (existing), suspend, testStream, seedTest, epg_*
 *   owner   → activate  (Super Admin only, per Part 6)
 *
 * Stream URLs and token settings are only ever returned to a caller who may
 * manage the channel (edit). Every write is audited.
 *
 * Contract: POST /api/v1/live/admin
 * Permission: live_channels.view · .create · .edit · owner (activate)
 */

const TEST_STREAM_URL = "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8";

/**
 * The placeholder channels seeded for development. Original names and original
 * artwork: nothing here imitates a real broadcaster, and every channel carries
 * is_test so it can never be active in production.
 */
const PLACEHOLDER_CHANNELS = [
  {
    name: "Nova News",
    slug: "nova-news",
    category: "news",
    sort_order: 10,
    logo: "https://base44.app/api/apps/6aec69fdc3f30f56f49fb2a7/files/mp/public/6aec69fdc3f30f56f49fb2a7/97aa10d75_nova-news.png",
  },
  {
    name: "Pulse Music",
    slug: "pulse-music",
    category: "music",
    sort_order: 20,
    logo: "https://base44.app/api/apps/6aec69fdc3f30f56f49fb2a7/files/mp/public/6aec69fdc3f30f56f49fb2a7/07b2f1ad8_pulse-music.png",
  },
  {
    name: "Arena Sports",
    slug: "arena-sports",
    category: "sports",
    sort_order: 30,
    logo: "https://base44.app/api/apps/6aec69fdc3f30f56f49fb2a7/files/mp/public/6aec69fdc3f30f56f49fb2a7/a556dc129_arena-sports.png",
  },
  {
    name: "Cine One",
    slug: "cine-one",
    category: "movies",
    sort_order: 40,
    logo: "https://base44.app/api/apps/6aec69fdc3f30f56f49fb2a7/files/mp/public/6aec69fdc3f30f56f49fb2a7/6e83d1d80_cine-one.png",
  },
  {
    name: "Little Stars Kids",
    slug: "little-stars-kids",
    category: "kids",
    sort_order: 50,
    is_kids: true,
    logo: "https://base44.app/api/apps/6aec69fdc3f30f56f49fb2a7/files/mp/public/6aec69fdc3f30f56f49fb2a7/d1cd2a932_little-stars-kids.png",
  },
  {
    name: "Spice Kitchen",
    slug: "spice-kitchen",
    category: "other",
    sort_order: 60,
    logo: "https://base44.app/api/apps/6aec69fdc3f30f56f49fb2a7/files/mp/public/6aec69fdc3f30f56f49fb2a7/2b0726a22_spice-kitchen.png",
  },
];

function placeholderDescription(name: string) {
  return `${name} is a placeholder test channel with sample artwork. Public HLS sample loop, not licensed content — replace it with a signed channel before launch.`;
}

const CHANNEL_FIELDS = [
  "name",
  "slug",
  "logo",
  "description",
  "category",
  "language_id",
  "origin_country",
  "sort_order",
  "is_kids",
  "maturity_rating_id",
  "min_plan_tier",
  "allowed_countries",
  "blocked_countries",
  "stream_url",
  "backup_stream_url",
  "stream_type",
  "token_config",
  "licensor_id",
  "contract_ref",
  "contract_start",
  "contract_end",
  "agreement_file",
  "signed_confirmed_by",
  "signed_confirmed_at",
  "is_test",
];

// ===== LOGIC (portable) =====
export async function accessFor(user, liveRepo) {
  if (!user?.id) throw forbidden("Sign in to manage live channels.");
  if (isOwner(user)) return { owner: true, view: true, create: true, edit: true, manage: true };
  const [assignments, rolePermissions] = await Promise.all([
    liveRepo.listAssignments(user.id),
    liveRepo.listRolePermissions(),
  ]);
  const map = permissionsForUser(user, assignments, rolePermissions);
  const edit = can(map, "live_channels", "edit");
  return {
    owner: false,
    view: edit || can(map, "live_channels", "view") || can(map, "live_channels", "create"),
    create: edit || can(map, "live_channels", "create"),
    edit,
    manage: edit,
  };
}

function requireAccess(access, level) {
  if (!access[level]) throw forbidden("You do not have access to do that with live channels.");
}

/** Normalise and validate the editor's payload into a channel patch. */
export function normalizeChannel(input, { existing = null, environment = "development" } = {}) {
  const patch = {};
  for (const field of CHANNEL_FIELDS) {
    if (input?.[field] !== undefined) patch[field] = input[field];
  }

  const name = String(input?.name ?? existing?.name ?? "").trim();
  if (!name) throw validation("Give the channel a name.");
  patch.name = name.slice(0, 120);
  patch.slug = slugify(input?.slug || name);

  if (input?.category !== undefined && !LIVE_CATEGORIES.includes(input.category)) {
    throw validation("Choose a category.");
  }
  if (input?.stream_url !== undefined && !isHttpsHlsUrl(input.stream_url)) {
    throw validation("The stream URL must be an https .m3u8 manifest.");
  }
  if (input?.backup_stream_url && !isHttpsHlsUrl(input.backup_stream_url)) {
    throw validation("The backup URL must be an https .m3u8 manifest.");
  }
  const streamType = input?.stream_type === "tokenised" ? "tokenised" : "fixed";
  patch.stream_type = streamType;
  patch.token_config = normalizeTokenConfig(input?.token_config ?? existing?.token_config);
  if (streamType === "tokenised" && !patch.token_config.secret_name) {
    throw validation("A tokenised channel needs the name of the Secret that holds its signing key.");
  }

  if (input?.contract_start) patch.contract_start = zonedToUtc(input.contract_start, "UTC") ?? "";
  if (input?.contract_end) patch.contract_end = zonedToUtc(input.contract_end, "UTC") ?? "";
  const startMs = Date.parse(patch.contract_start ?? existing?.contract_start ?? "");
  const endMs = Date.parse(patch.contract_end ?? existing?.contract_end ?? "");
  if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs <= startMs) {
    throw validation("The contract end must be after its start.");
  }

  patch.min_plan_tier = Math.max(1, num(input?.min_plan_tier ?? existing?.min_plan_tier, 1));
  patch.allowed_countries = (input?.allowed_countries ?? existing?.allowed_countries ?? [])
    .map((code) => String(code).toUpperCase())
    .filter(Boolean)
    .slice(0, 250);
  patch.blocked_countries = (input?.blocked_countries ?? existing?.blocked_countries ?? [])
    .map((code) => String(code).toUpperCase())
    .filter(Boolean)
    .slice(0, 250);
  patch.sort_order = num(input?.sort_order ?? existing?.sort_order, 0);
  patch.is_kids = Boolean(input?.is_kids ?? existing?.is_kids);
  patch.is_test = Boolean(input?.is_test ?? existing?.is_test);

  // A production build can never carry a test channel.
  if (patch.is_test && environment === "production" && input?.is_test === true) {
    throw validation("A test channel cannot be enabled in production.");
  }

  // Status only moves through activate/suspend.
  delete patch.status;
  return patch;
}

/** Nothing that reveals the stream, its token settings or the contract leaves
 *  the server without manage permission. */
export function channelForClient(channel, { manage, environment, nowMs = Date.now(), viewersToday = 0 }) {
  if (!channel) return null;
  const contract = contractState(channel, nowMs);
  const checklist = activationChecklist(channel, { nowMs, environment });
  return {
    ...channelView(channel, { atMs: nowMs }),
    licensor_id: channel.licensor_id ?? "",
    contract_ref: channel.contract_ref ?? "",
    contract_start: channel.contract_start ?? "",
    contract_end: channel.contract_end ?? "",
    contract_days_left: contract.days_left,
    agreement_file: channel.agreement_file ?? "",
    signed_confirmed_by: channel.signed_confirmed_by ?? "",
    signed_confirmed_at: channel.signed_confirmed_at ?? "",
    stream_type: channel.stream_type ?? "fixed",
    has_stream_url: Boolean(channel.stream_url),
    has_backup_stream_url: Boolean(channel.backup_stream_url),
    token_config: manage ? normalizeTokenConfig(channel.token_config) : null,
    stream_url: manage ? (channel.stream_url ?? "") : "",
    backup_stream_url: manage ? (channel.backup_stream_url ?? "") : "",
    allowed_countries: channel.allowed_countries ?? [],
    blocked_countries: channel.blocked_countries ?? [],
    maturity_rating_id: channel.maturity_rating_id ?? "",
    sort_order: num(channel.sort_order, 0),
    suspended_reason: channel.suspended_reason ?? "",
    last_checked_at: channel.last_checked_at ?? "",
    last_error: channel.last_error ?? "",
    consecutive_failures: num(channel.consecutive_failures, 0),
    manifest_checked_at: channel.manifest_checked_at ?? "",
    manifest_check_ok: Boolean(channel.manifest_check_ok),
    viewers_today: viewersToday,
    checklist,
  };
}

async function environmentOf(liveRepo) {
  const setting = await liveRepo.getSetting("app.environment");
  return String(setting?.value ?? "development");
}

async function viewersTodayByChannel(liveRepo, nowMs) {
  const midnight = new Date(nowMs);
  midnight.setUTCHours(0, 0, 0, 0);
  const sessions = await liveRepo.listLiveSessionsSince(midnight.toISOString(), 2000);
  const counts = new Map();
  for (const session of sessions) {
    const key = session.channel_id || "";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export async function runLiveAdmin({ user, action, input, liveRepo }) {
  const access = await accessFor(user, liveRepo);
  const environment = await environmentOf(liveRepo);
  const nowMs = Date.now();

  switch (action) {
    /* ------------------------------- options ------------------------------- */
    case "options": {
      requireAccess(access, "view");
      const [plans, licensors, languages, ratings] = await Promise.all([
        liveRepo.options.plans(),
        liveRepo.options.licensors(),
        liveRepo.options.languages(),
        liveRepo.options.ratings(),
      ]);
      return {
        environment,
        can_manage: access.manage,
        can_activate: access.owner,
        categories: LIVE_CATEGORIES,
        statuses: LIVE_STATUSES,
        plans: (plans ?? []).map((plan) => ({ id: plan.id, name: plan.name, tier_rank: num(plan.tier_rank, 1) })),
        licensors: (licensors ?? []).map((row) => ({ id: row.id, name: row.name })),
        languages: (languages ?? []).map((row) => ({ id: row.id, name: row.name, code: row.code ?? "" })),
        ratings: (ratings ?? []).map((row) => ({ id: row.id, name: row.name, min_age: num(row.min_age, 0) })),
        countries: await liveRepo.options.countries(),
      };
    }

    /* -------------------------------- list -------------------------------- */
    case "list": {
      requireAccess(access, "view");
      const rows = await liveRepo.listChannels();
      const viewers = await viewersTodayByChannel(liveRepo, nowMs);
      const query = String(input?.q ?? "").trim().toLowerCase();
      const filtered = rows.filter((channel) => {
        if (input?.status && channel.status !== input.status) return false;
        if (input?.category && channel.category !== input.category) return false;
        if (input?.health && (channel.health_status ?? "unknown") !== input.health) return false;
        if (query && !String(channel.name ?? "").toLowerCase().includes(query)) return false;
        return true;
      });
      return {
        channels: filtered.map((channel) =>
          channelForClient(channel, {
            manage: access.manage,
            environment,
            nowMs,
            viewersToday: viewers.get(channel.id) ?? 0,
          }),
        ),
        total: filtered.length,
      };
    }

    /* --------------------------------- get -------------------------------- */
    case "get": {
      requireAccess(access, "view");
      const channel = await liveRepo.getChannel(String(input?.channel_id ?? ""));
      if (!channel) throw notFound("That channel does not exist.");
      const from = new Date(nowMs - 6 * 3600000).toISOString();
      const to = new Date(nowMs + 48 * 3600000).toISOString();
      const [programmes, checks] = await Promise.all([
        liveRepo.listProgrammesBetween(channel.id, from, to),
        liveRepo.listChecks(channel.id, 20),
      ]);
      const viewers = await viewersTodayByChannel(liveRepo, nowMs);
      return {
        channel: channelForClient(channel, {
          manage: access.manage,
          environment,
          nowMs,
          viewersToday: viewers.get(channel.id) ?? 0,
        }),
        programmes: programmes.map((row) => ({
          id: row.id,
          title: row.title,
          description: row.description ?? "",
          genre: row.genre ?? "",
          start_at: row.start_at,
          end_at: row.end_at,
          source: row.source ?? "manual",
        })),
        checks: checks.map((row) => ({
          id: row.id,
          checked_at: row.checked_at,
          result: row.result,
          http_status: num(row.http_status, 0),
          latency_ms: num(row.latency_ms, 0),
          url_checked: row.url_checked ?? "primary",
          message: row.message ?? "",
        })),
      };
    }

    /* -------------------------------- upsert ------------------------------- */
    case "upsert": {
      const existing = input?.channel_id ? await liveRepo.getChannel(String(input.channel_id)) : null;
      if (input?.channel_id && !existing) throw notFound("That channel does not exist.");
      requireAccess(access, existing ? "edit" : "create");

      const patch = normalizeChannel(input, { existing, environment });
      const duplicate = await liveRepo.getChannelBySlug(patch.slug);
      if (duplicate && duplicate.id !== existing?.id) {
        throw validation("That slug is already used by another channel.");
      }

      const saved = existing
        ? await liveRepo.updateChannel(existing.id, patch)
        : await liveRepo.createChannel({ ...patch, status: "draft" });

      await liveRepo.writeAudit({
        actor_user_id: user.id,
        actor_role: access.owner ? "admin" : "staff",
        action: existing ? "live.channel_updated" : "live.channel_created",
        entity_type: "LiveChannel",
        entity_id: saved.id,
        before: existing ? { name: existing.name, status: existing.status } : null,
        after: { name: saved.name, status: saved.status },
        occurred_at: new Date().toISOString(),
      });

      return { channel: channelForClient(saved, { manage: access.manage, environment, nowMs }) };
    }

    /* ------------------------------- activate ------------------------------ */
    case "activate": {
      // Part 6: publishing a channel is Super Admin only — never a delegated edit.
      if (!access.owner) throw forbidden("Only a Super Admin can activate a live channel.");
      const channel = await liveRepo.getChannel(String(input?.channel_id ?? ""));
      if (!channel) throw notFound("That channel does not exist.");
      assertActivatable({ ...channel, stream_url: channel.stream_url }, { nowMs, environment });
      const saved = await liveRepo.updateChannel(channel.id, {
        status: "active",
        suspended_reason: "",
      });
      await liveRepo.writeAudit({
        actor_user_id: user.id,
        actor_role: "admin",
        action: "live.channel_activated",
        entity_type: "LiveChannel",
        entity_id: channel.id,
        before: { status: channel.status },
        after: { status: saved.status },
        occurred_at: new Date().toISOString(),
      });
      return { channel: channelForClient(saved, { manage: access.manage, environment, nowMs }) };
    }

    /* -------------------------------- suspend ------------------------------ */
    case "suspend": {
      requireAccess(access, "edit");
      const reason = String(input?.reason ?? "").trim();
      if (!reason) throw validation("Give a reason for suspending the channel.");
      const channel = await liveRepo.getChannel(String(input?.channel_id ?? ""));
      if (!channel) throw notFound("That channel does not exist.");
      const saved = await liveRepo.updateChannel(channel.id, {
        status: "suspended",
        suspended_reason: reason.slice(0, 300),
      });
      await liveRepo.writeAudit({
        actor_user_id: user.id,
        actor_role: access.owner ? "admin" : "staff",
        action: "live.channel_suspended",
        entity_type: "LiveChannel",
        entity_id: channel.id,
        before: { status: channel.status },
        after: { status: saved.status, suspended_reason: saved.suspended_reason },
        occurred_at: new Date().toISOString(),
      });
      return { channel: channelForClient(saved, { manage: access.manage, environment, nowMs }) };
    }

    /* ------------------------------ test stream ---------------------------- */
    case "testStream": {
      requireAccess(access, "edit");
      const url = String(input?.url ?? "").trim();
      if (!isHttpsHlsUrl(url)) throw validation("Enter an https .m3u8 manifest to test.");
      try {
        const probe = await probeManifest(url);
        const verdict = classifyHealth({
          httpStatus: probe.http_status,
          latencyMs: probe.latency_ms,
          isMaster: probe.is_master,
          mediaOk: probe.media_ok,
        });
        return {
          result: verdict.result,
          message: verdict.message,
          http_status: probe.http_status,
          latency_ms: probe.latency_ms,
          is_master: probe.is_master,
        };
      } catch (error) {
        return {
          result: "down",
          message: String(error?.message ?? "The request failed.").slice(0, 300),
          http_status: 0,
          latency_ms: 0,
          is_master: false,
        };
      }
    }

    /* ------------------------------- seed test ----------------------------- */
    case "seedTest": {
      requireAccess(access, "edit");

      let manifest = { result: "down", message: "Not checked yet.", http_status: 0, latency_ms: 0 };
      try {
        const probe = await probeManifest(TEST_STREAM_URL);
        manifest = {
          ...classifyHealth({
            httpStatus: probe.http_status,
            latencyMs: probe.latency_ms,
            isMaster: probe.is_master,
            mediaOk: probe.media_ok,
          }),
          http_status: probe.http_status,
          latency_ms: probe.latency_ms,
        };
      } catch (error) {
        manifest = {
          result: "down",
          message: String(error?.message ?? "The request failed.").slice(0, 300),
          http_status: 0,
          latency_ms: 0,
        };
      }

      const createdAt = new Date(nowMs).toISOString();

      // A channel seeded before the placeholders existed is renamed in place,
      // so its guide and history survive instead of being duplicated.
      const legacy = await liveRepo.getChannelBySlug("test-channel");
      const cineOne = PLACEHOLDER_CHANNELS.find((row) => row.slug === "cine-one");
      if (legacy && cineOne) {
        const takenBy = await liveRepo.getChannelBySlug("cine-one");
        if (!takenBy) {
          await liveRepo.updateChannel(legacy.id, {
            name: cineOne.name,
            slug: cineOne.slug,
            category: cineOne.category,
            logo: cineOne.logo,
            description: placeholderDescription(cineOne.name),
          });
        }
      }

      const hourStart = new Date(nowMs);
      hourStart.setUTCMinutes(0, 0, 0);
      const guideFrom = new Date(hourStart.getTime()).toISOString();
      const guideTo = new Date(hourStart.getTime() + 24 * 3600000).toISOString();

      const created: string[] = [];
      const skipped: string[] = [];

      for (const spec of PLACEHOLDER_CHANNELS) {
        let channel = await liveRepo.getChannelBySlug(spec.slug);

        if (channel) {
          if (channel.logo !== spec.logo) await liveRepo.updateChannel(channel.id, { logo: spec.logo });
          skipped.push(channel.name);
        } else {
          channel = await liveRepo.createChannel({
            name: spec.name,
            slug: spec.slug,
            logo: spec.logo,
            description: placeholderDescription(spec.name),
            category: spec.category,
            sort_order: spec.sort_order,
            is_kids: Boolean(spec.is_kids),
            is_test: true,
            stream_type: "fixed",
            stream_url: TEST_STREAM_URL,
            min_plan_tier: 1,
            allowed_countries: [],
            blocked_countries: [],
            signed_confirmed_by: "Seeded placeholder channel",
            signed_confirmed_at: createdAt,
            status: "active",
            health_status: manifest.result,
            last_checked_at: createdAt,
            last_error: manifest.result === "down" ? manifest.message : "",
            consecutive_failures: manifest.result === "down" ? 1 : 0,
            manifest_check_ok: manifest.result !== "down",
            manifest_checked_at: manifest.result !== "down" ? createdAt : "",
          });

          await liveRepo.createCheck({
            channel_id: channel.id,
            checked_at: createdAt,
            url_checked: "primary",
            http_status: num(manifest.http_status, 0),
            latency_ms: num(manifest.latency_ms, 0),
            result: manifest.result,
            message: String(manifest.message ?? "").slice(0, 400),
          });

          created.push(channel.name);
        }

        // 24 hours of guide, one block an hour from the current hour. Hours a
        // channel already covers are left alone, so re-seeding tops up only.
        const existingGuide = await liveRepo.listProgrammesBetween(channel.id, guideFrom, guideTo);
        const taken = new Set(existingGuide.map((row) => new Date(row.start_at).toISOString()));

        const blocks = Array.from({ length: 24 }, (_, index) => hourStart.getTime() + index * 3600000)
          .filter((start) => !taken.has(new Date(start).toISOString()))
          .map((start) => {
            const label = String(new Date(start).getUTCHours()).padStart(2, "0");
            return {
              channel_id: channel!.id,
              title: `${spec.name} — sample programme ${label}:00`,
              description: "Sample guide entry created with the placeholder test channel.",
              genre: "Other",
              start_at: new Date(start).toISOString(),
              end_at: new Date(start + 3600000).toISOString(),
              source: "manual",
            };
          });
        if (!blocks.length) continue;
        await Promise.all(blocks.map((row) => liveRepo.createProgramme(row)));

        await liveRepo.writeAudit({
          actor_user_id: user.id,
          actor_role: access.owner ? "admin" : "staff",
          action: "live.channel_seeded",
          entity_type: "LiveChannel",
          entity_id: channel.id,
          after: { name: channel.name, is_test: true, programmes: blocks.length },
          occurred_at: createdAt,
        });
      }

      return { created: created.length, created_names: created, existing: skipped };
    }

    /* --------------------------------- EPG -------------------------------- */
    case "epg_list": {
      requireAccess(access, "view");
      const channelId = String(input?.channel_id ?? "");
      const from = new Date(nowMs - 12 * 3600000).toISOString();
      const to = new Date(nowMs + 7 * 24 * 3600000).toISOString();
      const rows = await liveRepo.listProgrammesBetween(channelId, from, to);
      return {
        programmes: rows
          .sort((left, right) => Date.parse(left.start_at) - Date.parse(right.start_at))
          .map((row) => ({
            id: row.id,
            title: row.title,
            description: row.description ?? "",
            genre: row.genre ?? "",
            start_at: row.start_at,
            end_at: row.end_at,
            source: row.source ?? "manual",
          })),
      };
    }

    case "epg_upsert": {
      requireAccess(access, "edit");
      const channelId = String(input?.channel_id ?? "");
      if (!channelId) throw validation("Choose a channel first.");
      const timeZone = String(input?.timezone ?? "UTC");
      const startAt = zonedToUtc(input?.start_local ?? input?.start_at, timeZone);
      const endAt = zonedToUtc(input?.end_local ?? input?.end_at, timeZone);
      const existing = input?.id ? await liveRepo.listProgrammesBetween(channelId, startAt ?? "", endAt ?? "") : [];
      const { rows, errors } = validateGuideRows(
        [
          {
            line: 1,
            title: input?.title,
            start_at: startAt ?? "",
            end_at: endAt ?? "",
            description: input?.description,
            genre: input?.genre,
          },
        ],
        { channelId, existing: existing.filter((row) => row.id !== input?.id) },
      );
      if (errors.length) throw validation(errors[0].message);
      const row = input?.id
        ? await liveRepo.updateProgramme(String(input.id), { ...rows[0], source: "manual" })
        : await liveRepo.createProgramme({ ...rows[0], source: "manual" });
      await liveRepo.writeAudit({
        actor_user_id: user.id,
        action: input?.id ? "live.guide_updated" : "live.guide_created",
        entity_type: "EpgProgramme",
        entity_id: row.id,
        after: { channel_id: channelId, title: row.title, start_at: row.start_at },
        occurred_at: new Date().toISOString(),
      });
      return { programme: { id: row.id, title: row.title, start_at: row.start_at, end_at: row.end_at } };
    }

    case "epg_delete": {
      requireAccess(access, "edit");
      const id = String(input?.id ?? "");
      if (!id) throw validation("Which guide entry?");
      await liveRepo.deleteProgramme(id);
      await liveRepo.writeAudit({
        actor_user_id: user.id,
        action: "live.guide_deleted",
        entity_type: "EpgProgramme",
        entity_id: id,
        occurred_at: new Date().toISOString(),
      });
      return { deleted: true };
    }

    case "epg_import": {
      requireAccess(access, "edit");
      const channelId = String(input?.channel_id ?? "");
      if (!channelId) throw validation("Choose a channel first.");
      const timeZone = String(input?.timezone ?? "UTC");
      const parsed = parseGuideFile({
        format: String(input?.format ?? "csv"),
        content: String(input?.content ?? ""),
        timeZone,
      });
      const window = parsed.rows
        .map((row) => Date.parse(row.start_at))
        .filter((value) => Number.isFinite(value));
      const existing = window.length
        ? await liveRepo.listProgrammesBetween(
            channelId,
            new Date(Math.min(...window) - 12 * 3600000).toISOString(),
            new Date(Math.max(...window) + 12 * 3600000).toISOString(),
          )
        : [];
      const { rows, errors } = validateGuideRows(parsed.rows, { channelId, existing });
      const allErrors = [...parsed.errors, ...errors];

      if (!input?.commit) {
        return {
          preview: true,
          total: parsed.rows.length,
          valid: rows.length,
          rows: rows.map((row) => ({ title: row.title, start_at: row.start_at, end_at: row.end_at })),
          errors: allErrors,
        };
      }
      if (allErrors.length) {
        throw validation("Fix the listed rows before importing.", { errors: allErrors });
      }
      const created = [];
      for (const row of rows.slice(0, 500)) {
        created.push(await liveRepo.createProgramme({ ...row, source: String(input?.format ?? "csv") }));
      }
      await liveRepo.writeAudit({
        actor_user_id: user.id,
        action: "live.guide_imported",
        entity_type: "EpgProgramme",
        entity_id: channelId,
        after: { imported: created.length, format: String(input?.format ?? "csv") },
        occurred_at: new Date().toISOString(),
      });
      return { preview: false, imported: created.length, errors: [] };
    }

    /* ------------------------------- activation ---------------------------- */
    case "checklist": {
      requireAccess(access, "view");
      const channel = await liveRepo.getChannel(String(input?.channel_id ?? ""));
      if (!channel) throw notFound("That channel does not exist.");
      return { checklist: activationChecklist(channel, { nowMs, environment }), environment };
    }

    default:
      throw validation("Unknown action.");
  }
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await authenticate(base44);
    const body = await readBody(req);
    const db = base44.asServiceRole.entities;
    const liveRepo = {
      ...createLiveRepository(base44),
      options: {
        plans: () => db.Plan.filter({ is_active: true }, "tier_rank", 50).catch(() => []),
        licensors: () => db.Licensor.filter({}, "name", 200).catch(() => []),
        languages: () => db.Language.filter({}, "name", 200).catch(() => []),
        ratings: () => db.MaturityRating.filter({}, "min_age", 50).catch(() => []),
        async countries() {
          const markets = await db.Market.filter({}, "name", 100).catch(() => []);
          const codes = new Set();
          for (const market of markets) {
            for (const code of market?.countries ?? []) {
              if (code) codes.add(String(code).toUpperCase());
            }
            if (market?.country_code) codes.add(String(market.country_code).toUpperCase());
          }
          return Array.from(codes).sort();
        },
      },
    };
    const data = await runLiveAdmin({
      user,
      action: String(body?.action ?? "").trim(),
      input: body?.input ?? {},
      liveRepo,
    });
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});