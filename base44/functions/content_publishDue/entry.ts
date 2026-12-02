import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse } from "../../shared/accounts.ts";
import {
  auditRow,
  checkPublishReadiness,
  createCatalogueRepository,
  historyRow,
  toInstant,
} from "../../shared/catalogue.ts";
import { notifyAccount } from "../../shared/notifications.ts";

/**
 * content_publishDue — the scheduled publishing job. Publishes every approved,
 * scheduled title whose publish_at has passed. Called every 15 minutes by the
 * "Publish scheduled titles" automation; it can also be run by hand by staff
 * with publishing.approve.
 *
 * Contract: POST /api/v1/internal/jobs/content-publish-due → { published, titles, skipped }
 * Permission: system (scheduled job) / publishing.approve (manual run)
 */

// ===== LOGIC (portable) =====
export async function publishDue(repo, guard, user, req) {
  if (user) await guard("publishing", "approve");

  const rows = await repo.listTitles({ status: "scheduled" }, "publish_at", 200);
  const due = rows.filter((row) => {
    if (row.deleted_at) return false;
    const at = toInstant(row.publish_at);
    return Number.isFinite(at) && at <= Date.now();
  });

  const published = [];
  const skipped = [];
  for (const title of due) {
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
    const blockers = checkPublishReadiness({
      title,
      localizations,
      genres: genreLinks,
      seasons,
      episodes,
      artworks,
      videoAssets: [...titleAssets, ...episodeAssets],
      licenceWindows: windows,
      now: new Date().toISOString(),
    });
    if (blockers.length) {
      skipped.push({ id: title.id, reason: "publish_checks_failed" });
      continue;
    }
    await repo.updateTitle(title.id, { status: "published" });
    await repo.createHistory(
      historyRow({
        entity_type: "title",
        entity_id: title.id,
        from_status: "scheduled",
        to_status: "published",
        changed_by: "system",
        comment: "Published at its scheduled time.",
      }),
    );
    await repo.createAudit(
      auditRow(user, req, {
        action: "catalogue.title.publish_due",
        entity_type: "Title",
        entity_id: title.id,
        before: { status: "scheduled", publish_at: title.publish_at },
        after: { status: "published" },
      }),
    );
    published.push(title.id);
  }

  return { published: published.length, titles: published, skipped };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createCatalogueRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const data = await publishDue(
      createRepository(base44),
      createPermissionGuard(base44, user),
      user,
      req,
    );
    await notifyReminders(base44, data.titles ?? []);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});

/**
 * Everyone who set a reminder on a title that just published gets the
 * "now available" message (the new-releases preference applies).
 */
async function notifyReminders(base44, titleIds) {
  if (!titleIds.length) return;
  const db = base44.asServiceRole.entities;
  for (const titleId of titleIds) {
    const title = await db.Title.get(titleId).catch(() => null);
    if (!title) continue;
    const reminders = await db.Reminder.filter({ title_id: titleId, reminder_type: "release" }, "-created_date", 500);
    const seen = new Set();
    for (const reminder of reminders) {
      const profile = await db.Profile.get(reminder.profile_id).catch(() => null);
      if (!profile?.account_id || seen.has(profile.account_id)) continue;
      seen.add(profile.account_id);
      await notifyAccount(
        base44,
        profile.account_id,
        "content.reminder_released",
        { title_name: title.original_title, action_url: `/title/${title.slug}` },
        title.id,
      );
      await db.Reminder.update(reminder.id, { notified_at: new Date().toISOString() });
    }
  }
}