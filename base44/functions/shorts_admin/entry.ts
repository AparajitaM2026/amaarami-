import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody, validation } from "../../shared/accounts.ts";
import { can, createAuthzRepository, forbidden, isOwner, permissionsForUser } from "../../shared/authz.ts";
import { windowIsActive } from "../../shared/rightsRules.ts";
import {
  SHORT_CTA_TYPES,
  SHORT_RATIO_MAX,
  SHORT_RATIO_MIN,
  SHORT_STATUSES,
  SHORT_TRANSITIONS,
  SHORT_TYPES,
  createShortsRepository,
  normalizeShortInput,
  originalRightsIssue,
} from "../../shared/shorts.ts";

/**
 * shorts_admin — the back office for vertical clips.
 *
 * One function, one permission check per action:
 *   view    → options, list, get, titles
 *   create  → create
 *   edit    → update, submit, archive, feature, subtitle_add
 *   approve → approve, reject, publish   (shorts.publish)
 *
 * A Short is always a clip of a title we hold rights for: publishing is
 * refused while the linked title has no active window that carries clip rights.
 *
 * Contract: POST /api/v1/admin/shorts
 * Permission: shorts.view · shorts.create/edit · shorts.approve
 */
export async function accessFor(user, authzRepo) {
  if (!user?.id) return { owner: false, view: false, manage: false, publish: false };
  if (isOwner(user)) return { owner: true, view: true, manage: true, publish: true };
  const assignments = await authzRepo.listAssignments(user.id);
  const rolePermissions = await authzRepo.listPermissionsByRoleIds(
    assignments.map((row) => row.staff_role_id).filter(Boolean),
  );
  const map = permissionsForUser(user, assignments, rolePermissions);
  const edit = can(map, "shorts", "edit") || can(map, "shorts", "create");
  return {
    owner: false,
    view: can(map, "shorts", "view") || edit || can(map, "shorts", "approve"),
    manage: edit,
    publish: can(map, "shorts", "approve"),
  };
}

function requireAccess(access, level) {
  if (!access[level]) throw forbidden("You do not have access to do that with clips.");
}

/** Server-side re-check of the clip: vertical, short, and an MP4. */
export function assertClipPlayable(short) {
  const url = String(short?.video_file ?? "");
  if (!url && !short?.video_asset_id) throw validation("Upload the vertical clip first.");
  if (url && !/\.mp4($|\?)/i.test(url)) throw validation("The clip must be an MP4 file.");
  const poster = String(short?.poster_image ?? "");
  if (!poster) throw validation("A poster image is required.");
  const duration = Number(short?.duration_sec ?? 0);
  if (!Number.isFinite(duration) || duration < 5 || duration > 90) {
    throw validation("Clips must be between 5 and 90 seconds.");
  }
  const width = Number(short?.width ?? 0);
  const height = Number(short?.height ?? 0);
  if (width && height) {
    const ratio = height / width;
    if (ratio < SHORT_RATIO_MIN || ratio > SHORT_RATIO_MAX) {
      throw validation("This clip is not vertical (9:16).");
    }
  }
}

/** An original needs confirmed, live rights before it can go on air. */
export function assertOriginalRights(short, nowIso) {
  const issue = originalRightsIssue(short, nowIso);
  if (issue) throw validation(issue);
}

/** Clips follow the title's licence; originals follow their own rights row. */
export async function assertShortRights(repo, short) {
  if (short.short_type === "original") {
    assertOriginalRights(short, new Date().toISOString());
    return null;
  }
  return assertClipRights(repo, short);
}

/** The linked title's window must allow clips, right now. */
export async function assertClipRights(repo, short) {
  const title = await repo.getTitle(short.linked_title_id);
  if (!title || title.deleted_at) throw validation("The linked title no longer exists.");
  const windows = await repo.listLicenceWindows(short.linked_title_id);
  const at = Date.now();
  const allowed = windows.some((row) => windowIsActive(row, at) && row.clip_rights !== false);
  if (!allowed) {
    throw validation(
      "This title's licence does not allow clips right now. Turn on clip rights on an active licence window, or wait for one to start.",
    );
  }
  return title;
}

export async function runShortsAdmin({ user, action, input, repo, authzRepo, options }) {
  const access = await accessFor(user, authzRepo);
  const nowMs = Date.now();

  const history = async (short, from, to, comment = "") => {
    await repo.createHistory({
      entity_type: "short",
      entity_id: short.id,
      from_status: from,
      to_status: to,
      changed_by: user.id,
      comment: String(comment ?? "").slice(0, 1000),
    });
  };
  const audit = async (name, short, before = null, after = null) => {
    await repo.createAudit({
      actor_user_id: user.id,
      actor_role: isOwner(user) ? "admin" : "staff",
      action: name,
      entity_type: "Short",
      entity_id: short.id,
      before,
      after,
      occurred_at: new Date().toISOString(),
    });
  };

  switch (action) {
    case "options": {
      requireAccess(access, "view");
      const [languages, ratings, assets, genres, tags, licensors, collections, channels] =
        await Promise.all([
          options.languages(),
          options.ratings(),
          repo.listVideoAssets(),
          repo.listGenres(),
          repo.listTags(),
          repo.listLicensors(),
          repo.listCollections(),
          repo.listLiveChannels(),
        ]);
      return {
        can_manage: access.manage,
        can_publish: access.publish,
        short_types: SHORT_TYPES,
        cta_types: SHORT_CTA_TYPES,
        genres: (genres ?? []).map((row) => ({ id: row.id, name: row.name })),
        tags: (tags ?? []).map((row) => ({ id: row.id, name: row.name })),
        licensors: (licensors ?? []).map((row) => ({ id: row.id, name: row.name })),
        collections: (collections ?? [])
          .filter((row) => row.status === "published")
          .map((row) => ({ id: row.id, name: row.name, slug: row.slug ?? "" })),
        live_channels: (channels ?? [])
          .filter((row) => row.status === "active")
          .map((row) => ({ id: row.id, name: row.name, slug: row.slug ?? "" })),
        statuses: SHORT_STATUSES,
        languages: (languages ?? []).map((row) => ({ id: row.id, name: row.name, code: row.code ?? "" })),
        ratings: (ratings ?? []).map((row) => ({ id: row.id, code: row.code, min_age: Number(row.min_age ?? 0) })),
        video_assets: (assets ?? []).map((row) => ({
          id: row.id,
          playback_ref: row.playback_ref ?? "",
          owner_id: row.owner_id ?? "",
          max_resolution: row.max_resolution ?? "",
        })),
        limits: {
          min_sec: 5,
          max_sec: 90,
          max_mb: 200,
          ratio_min: SHORT_RATIO_MIN,
          ratio_max: SHORT_RATIO_MAX,
        },
      };
    }

    // New originals default to our own rights holder; create it the first time.
    case "own_production": {
      requireAccess(access, "manage");
      const owners = await repo.listLicensors();
      const existing = (owners ?? []).find(
        (row) => String(row.name ?? "").trim().toLowerCase() === "own production",
      );
      if (existing) return { licensor_id: existing.id, name: existing.name };
      const created = await repo.createLicensor({
        name: "Own production",
        status: "active",
        royalty_model: "flat_fee",
        contract_ref: "In-house",
      });
      return { licensor_id: created.id, name: created.name };
    }

    case "titles": {
      requireAccess(access, "view");
      const query = String(input?.q ?? "").trim();
      return { titles: await options.titles(query) };
    }

    case "list": {
      requireAccess(access, "view");
      const rows = await repo.listShorts({}, { sort: "-created_date", limit: 500 });
      const titleIds = [...new Set(rows.map((row) => row.linked_title_id).filter(Boolean))];
      const titles = await repo.listTitlesByIds(titleIds);
      const titleById = new Map(titles.map((row) => [row.id, row]));
      const query = String(input?.q ?? "").trim().toLowerCase();
      const items = rows
        .filter((row) => {
          if (input?.status && row.status !== input.status) return false;
          if (input?.short_type && (row.short_type ?? "clip") !== input.short_type) return false;
          if (input?.linked_title_id && row.linked_title_id !== input.linked_title_id) return false;
          if (input?.featured === true && row.is_featured !== true) return false;
          if (input?.featured === false && row.is_featured === true) return false;
          if (query) {
            const haystack = `${row.title ?? ""} ${titleById.get(row.linked_title_id)?.original_title ?? ""}`.toLowerCase();
            if (!haystack.includes(query)) return false;
          }
          return true;
        })
        .map((row) => ({
          id: row.id,
          title: row.title,
          poster_image: row.poster_image ?? "",
          short_type: row.short_type ?? "clip",
          linked_title_id: row.linked_title_id,
          linked_title_name: titleById.get(row.linked_title_id)?.original_title ?? "",
          rights_end: row.rights_end ?? "",
          rights_confirmed: row.rights_confirmed === true,
          duration_sec: Number(row.duration_sec) || 0,
          status: row.status,
          is_featured: row.is_featured === true,
          featured_rank: Number(row.featured_rank) || 0,
          views: Number(row.views) || 0,
          completions: Number(row.completions) || 0,
          completion_rate:
            Number(row.views) > 0 ? Math.round((Number(row.completions) / Number(row.views)) * 1000) / 10 : 0,
          full_title_clicks: Number(row.full_title_clicks) || 0,
          publish_at: row.publish_at ?? "",
          rejection_reason: row.rejection_reason ?? "",
        }));
      return { items, total: items.length };
    }

    case "get": {
      requireAccess(access, "view");
      const short = await repo.getShort(String(input?.short_id ?? ""));
      if (!short) throw notFound("That short does not exist.");
      const [title, owner, subtitles, rows] = await Promise.all([
        short.linked_title_id ? repo.getTitle(short.linked_title_id) : Promise.resolve(null),
        short.rights_owner_id ? repo.getLicensor(short.rights_owner_id) : Promise.resolve(null),
        repo.listSubtitlesByShortIds([short.id]),
        repo.listHistory(short.id),
      ]);
      let ctaTargetName = "";
      if (short.cta_target_id) {
        if (short.cta_type === "title") {
          ctaTargetName = (await repo.getTitle(short.cta_target_id))?.original_title ?? "";
        } else if (short.cta_type === "collection") {
          ctaTargetName = (await repo.getCollection(short.cta_target_id))?.name ?? "";
        } else if (short.cta_type === "live_channel") {
          ctaTargetName = (await repo.getLiveChannel(short.cta_target_id))?.name ?? "";
        }
      }
      return {
        short,
        linked_title: title
          ? { id: title.id, original_title: title.original_title, slug: title.slug, status: title.status, maturity_rating_id: title.maturity_rating_id }
          : null,
        rights_owner_name: owner?.name ?? "",
        cta_target_name: ctaTargetName,
        subtitles: (subtitles ?? []).map((row) => ({
          id: row.id,
          language_code: row.language_code,
          kind: row.kind ?? "subtitles",
          file_url: row.file_url,
          is_default: row.is_default === true,
        })),
        history: (rows ?? []).map((row) => ({
          id: row.id,
          from_status: row.from_status ?? "",
          to_status: row.to_status,
          changed_by: row.changed_by ?? "",
          comment: row.comment ?? "",
          created_date: row.created_date,
        })),
        can_manage: access.manage,
        can_publish: access.publish,
      };
    }

    case "create":
    case "update": {
      const existing = input?.short_id ? await repo.getShort(String(input.short_id)) : null;
      if (input?.short_id && !existing) throw notFound("That short does not exist.");
      requireAccess(access, "manage");
      const shortType = String(input?.short_type ?? existing?.short_type ?? "clip");
      const titleId = shortType === "clip" ? String(input?.linked_title_id ?? existing?.linked_title_id ?? "") : "";
      const title = titleId ? await repo.getTitle(titleId) : null;
      const ratings = await repo.listRatings();
      const patch = normalizeShortInput(input, { existing, title, ratings }, user);

      const saved = existing
        ? await repo.updateShort(existing.id, patch)
        : await repo.createShort({
            ...patch,
            status: "draft",
            created_by: user.id,
            views: 0,
            likes: 0,
            shares: 0,
            full_title_clicks: 0,
            completions: 0,
          });
      if (!existing) await history(saved, "", "draft", "Created");
      await audit(existing ? "shorts.short_updated" : "shorts.short_created", saved, existing ?? null, {
        title: saved.title,
        status: saved.status,
      });
      return { short: saved };
    }

    case "submit": {
      requireAccess(access, "manage");
      const short = await repo.getShort(String(input?.short_id ?? ""));
      if (!short) throw notFound("That short does not exist.");
      if (!SHORT_TRANSITIONS.submit.from.includes(short.status)) {
        throw validation("Only a draft can be sent for review.");
      }
      assertClipPlayable(short);
      if (short.short_type === "original") assertOriginalRights(short, new Date().toISOString());
      const saved = await repo.updateShort(short.id, { status: "in_review", rejection_reason: "" });
      await history(saved, short.status, "in_review", String(input?.comment ?? ""));
      await audit("shorts.short_submitted", saved, { status: short.status }, { status: saved.status });
      return { short: saved };
    }

    case "approve": {
      requireAccess(access, "publish");
      const short = await repo.getShort(String(input?.short_id ?? ""));
      if (!short) throw notFound("That clip does not exist.");
      if (!SHORT_TRANSITIONS.approve.from.includes(short.status)) {
        throw validation("Only a clip in review can be approved.");
      }
      assertClipPlayable(short);
      await assertShortRights(repo, short);
      const saved = await repo.updateShort(short.id, { reviewed_by: user.id, rejection_reason: "" });
      await audit("shorts.short_approved", saved, { reviewed_by: short.reviewed_by ?? "" }, { reviewed_by: user.id });
      return { short: saved };
    }

    case "reject": {
      requireAccess(access, "publish");
      const reason = String(input?.reason ?? "").trim();
      if (!reason) throw validation("Give a reason for rejecting the clip.");
      const short = await repo.getShort(String(input?.short_id ?? ""));
      if (!short) throw notFound("That clip does not exist.");
      const saved = await repo.updateShort(short.id, {
        status: "draft",
        reviewed_by: user.id,
        rejection_reason: reason.slice(0, 600),
      });
      await history(saved, short.status, "draft", reason);
      await audit("shorts.short_rejected", saved, { status: short.status }, { status: "draft", reason });
      return { short: saved };
    }

    case "publish": {
      requireAccess(access, "publish");
      const short = await repo.getShort(String(input?.short_id ?? ""));
      if (!short) throw notFound("That clip does not exist.");
      if (!SHORT_TRANSITIONS.publish.from.includes(short.status)) {
        throw validation("That clip cannot be published from its current status.");
      }
      assertClipPlayable(short);
      await assertShortRights(repo, short);
      const publishAt = input?.publish_at ? new Date(String(input.publish_at)) : null;
      const saved = await repo.updateShort(short.id, {
        status: "published",
        published_by: user.id,
        reviewed_by: short.reviewed_by || user.id,
        rejection_reason: "",
        publish_at: publishAt && Number.isFinite(publishAt.getTime())
          ? publishAt.toISOString()
          : short.publish_at || new Date().toISOString(),
      });
      await history(saved, short.status, "published", String(input?.comment ?? ""));
      await audit("shorts.short_published", saved, { status: short.status }, { status: "published" });
      return { short: saved };
    }

    case "archive": {
      requireAccess(access, "manage");
      const short = await repo.getShort(String(input?.short_id ?? ""));
      if (!short) throw notFound("That clip does not exist.");
      if (!SHORT_TRANSITIONS.archive.from.includes(short.status)) {
        throw validation("That clip is already archived.");
      }
      const saved = await repo.updateShort(short.id, { status: "archived", is_featured: false });
      await history(saved, short.status, "archived", String(input?.comment ?? ""));
      await audit("shorts.short_archived", saved, { status: short.status }, { status: "archived" });
      return { short: saved };
    }

    case "bulk": {
      const ids = (Array.isArray(input?.ids) ? input.ids : []).map(String).slice(0, 100);
      const wanted = String(input?.status ?? "");
      if (!ids.length) throw validation("Select at least one clip.");
      if (!["published", "archived"].includes(wanted)) throw validation("Bulk actions are publish and archive.");
      requireAccess(access, wanted === "published" ? "publish" : "manage");
      const saved = [];
      const skipped = [];
      for (const id of ids) {
        const short = await repo.getShort(id);
        if (!short) {
          skipped.push({ id, message: "That clip no longer exists." });
          continue;
        }
        try {
          if (wanted === "published") {
            assertClipPlayable(short);
            await assertShortRights(repo, short);
          }
          const next = await repo.updateShort(id, {
            status: wanted,
            ...(wanted === "published"
              ? { published_by: user.id, publish_at: short.publish_at || new Date().toISOString() }
              : { is_featured: false }),
          });
          await history(next, short.status, wanted, "Bulk action");
          await audit(wanted === "published" ? "shorts.short_published" : "shorts.short_archived", next, { status: short.status }, { status: wanted });
          saved.push(id);
        } catch (error) {
          skipped.push({ id, message: String(error?.message ?? "Failed.") });
        }
      }
      return { updated: saved, updated_count: saved.length, skipped };
    }

    case "feature": {
      requireAccess(access, "manage");
      const short = await repo.getShort(String(input?.short_id ?? ""));
      if (!short) throw notFound("That clip does not exist.");
      const isFeatured = input?.is_featured !== false;
      const rank = isFeatured
        ? Math.min(3, Math.max(1, Math.round(Number(input?.featured_rank ?? short.featured_rank ?? 1)) || 1))
        : 0;
      if (isFeatured) {
        // Three featured slots: the rank is exclusive, so claiming one releases it.
        const holders = (await repo.listShorts({ is_featured: true }, { limit: 50 })).filter(
          (row) => row.id !== short.id && Number(row.featured_rank) === rank,
        );
        for (const holder of holders) {
          await repo.updateShort(holder.id, { is_featured: false, featured_rank: 0 });
        }
      }
      const saved = await repo.updateShort(short.id, { is_featured: isFeatured, featured_rank: rank });
      await audit("shorts.short_featured", saved, { is_featured: short.is_featured === true }, { is_featured: isFeatured, featured_rank: rank });
      return { short: saved };
    }

    case "subtitle_add": {
      requireAccess(access, "manage");
      const short = await repo.getShort(String(input?.short_id ?? ""));
      if (!short) throw notFound("That clip does not exist.");
      const fileUrl = String(input?.file_url ?? "").trim();
      const language = String(input?.language_code ?? "").trim();
      if (!fileUrl) throw validation("Upload a WebVTT or SRT file first.");
      if (!language) throw validation("Choose the subtitle language.");
      const row = await repo.createSubtitle({
        short_id: short.id,
        video_asset_id: short.video_asset_id || "",
        language_code: language,
        kind: String(input?.kind ?? "subtitles"),
        file_url: fileUrl,
        format: String(input?.format ?? "vtt"),
        is_default: input?.is_default === true,
        status: "ready",
      });
      await audit("shorts.subtitle_added", short, null, { language_code: language });
      return { subtitle: { id: row.id, language_code: row.language_code, file_url: row.file_url } };
    }

    default:
      throw validation("Unknown action.");
  }
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user?.id) {
      return Response.json(
        { ok: false, error: { code: "unauthenticated", message: "Sign in to continue." } },
        { status: 401 },
      );
    }
    const body = await readBody(req);
    const db = base44.asServiceRole.entities;
    const repo = createShortsRepository(base44);
    const data = await runShortsAdmin({
      user,
      action: String(body?.action ?? "").trim(),
      input: body?.input ?? {},
      repo,
      authzRepo: createAuthzRepository(base44),
      options: {
        languages: () => db.Language.filter({}, "name", 200).catch(() => []),
        ratings: () => db.MaturityRating.filter({}, "min_age", 50).catch(() => []),
        async titles(query) {
          const rows = await db.Title.filter({ deleted_at: { $exists: false } }, "-updated_date", 400).catch(() => []);
          const term = String(query ?? "").toLowerCase();
          return rows
            .filter((row) => !term || String(row.original_title ?? "").toLowerCase().includes(term))
            .slice(0, 30)
            .map((row) => ({
              id: row.id,
              original_title: row.original_title,
              status: row.status,
              type: row.type,
              maturity_rating_id: row.maturity_rating_id ?? "",
            }));
        },
      },
    });
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});