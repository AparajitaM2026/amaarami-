import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse } from "../../shared/accounts.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import {
  EXPIRY_BUCKETS,
  daysUntilEnd,
  toMs,
  unlicensedPublished,
} from "../../shared/rightsRules.ts";
import { auditRow } from "../../shared/catalogue.ts";

/**
 * licence_expiryCheck — the daily rights job. Finds windows ending in 30, 7 and
 * 1 days, records a simulated email for every staff member who can edit rights,
 * and returns the published titles with no active window anywhere.
 *
 * It never unpublishes anything: the availability rule simply stops showing a
 * title once its last window ends.
 *
 * Contract: POST /api/v1/internal/jobs/licence-expiry-check
 * Permission: system (scheduled job) / rights.edit (manual run)
 */

// ===== LOGIC (portable) =====
/** The end date as YYYY-MM-DD, read as UTC when it carries no zone. */
function isoDay(value) {
  const at = toMs(value);
  return Number.isFinite(at) ? new Date(at).toISOString().slice(0, 10) : String(value ?? "");
}

export async function checkLicenceExpiry(repo, guard, user, req, nowIso) {
  if (user) await guard("rights", "edit");

  const windows = await repo.listLicenceWindows({}, 500);
  const titleIds = [...new Set(windows.map((row) => row.title_id))];
  const nameById = new Map();
  if (titleIds.length) {
    const [titles, localizations] = await Promise.all([
      repo.listTitles({ id: { $in: titleIds } }, "-created_date", 500),
      repo.listLocalizationsByTitleIds(titleIds),
    ]);
    const english = new Map(
      localizations.filter((row) => row.language_code === "en").map((row) => [row.title_id, row.name]),
    );
    for (const title of titles) {
      nameById.set(title.id, english.get(title.id) || title.original_title);
    }
  }

  const recipients = (await repo.listRightsEditors()).slice(0, 10);
  const licensorRows = await repo.listLicensors({}, 200);
  const licensorById = new Map(licensorRows.map((row) => [row.id, row.name]));

  // One email per window per threshold per person: anything already recorded
  // carries its dedupe key, so a rerun (or the daily job) never repeats it.
  const previous = await repo.listExpiryMessages();
  const alreadySent = new Set(
    previous.map((row) => row?.payload?.dedupe_key).filter(Boolean),
  );

  const buckets = {};
  const messages = [];

  // One reminder per window: each window is assigned only its nearest threshold,
  // so a window six days from expiry gets the 7-day email and not the 30-day one
  // as well. The dedupe key keeps any threshold from being sent twice.
  const assignments = [];
  for (const window of windows) {
    const daysLeft = daysUntilEnd(window, nowIso);
    if (!Number.isFinite(daysLeft) || daysLeft < 0) continue;
    const nearest = [...EXPIRY_BUCKETS]
      .sort((left, right) => left - right)
      .find((bucket) => daysLeft <= bucket);
    if (!nearest) continue;
    assignments.push({ window, days: nearest });
  }

  for (const days of EXPIRY_BUCKETS) {
    buckets[String(days)] = assignments.filter((row) => row.days === days).length;
  }

  {
    for (const { window, days } of assignments) {
      const titleName = nameById.get(window.title_id) || window.title_id;
      const licensorName = licensorById.get(window.licensor_id) || "No licensor recorded";
      const endsOn = isoDay(window.end_at);
      const unit = days === 1 ? "day" : "days";
      const subject = `Licence ending in ${days} ${unit}: ${titleName}`;
      const body =
        `${titleName} loses its licence in ${days} ${unit}.\n\n` +
        `Title: ${titleName}\n` +
        `Licensor: ${licensorName}\n` +
        `Ends: ${endsOn}`;

      for (const recipient of recipients) {
        if (!recipient.email) continue;
        const dedupeKey = `${window.id}:${days}:${recipient.id}`;
        if (alreadySent.has(dedupeKey)) continue;
        alreadySent.add(dedupeKey);

        const message = await repo.createMessage({
          channel: "email",
          recipient: recipient.email,
          template_code: "licence.expiry",
          payload: {
            subject,
            body,
            dedupe_key: dedupeKey,
            variables: {
              days,
              licence_window_id: window.id,
              title_id: window.title_id,
              title: titleName,
              licensor: licensorName,
              ends_on: endsOn,
            },
          },
          status: "simulated",
          provider: "simulator",
          provider_message_id: `sim_${crypto.randomUUID()}`,
          is_simulated: true,
        });
        messages.push(message.id);
      }
    }
  }

  const published = await repo.listTitles({ status: "published" }, "-updated_date", 500);
  const allWindows = await repo.listLicenceWindowsByTitleIds(published.map((row) => row.id));
  const unlicensed = unlicensedPublished(published, allWindows, nowIso);

  await repo.createAudit(
    auditRow(user, req, {
      action: "rights.expiry_check",
      entity_type: "LicenceWindow",
      after: { buckets, messages: messages.length, unlicensed: unlicensed.length },
    }),
  );

  return {
    buckets,
    messages_created: messages.length,
    recipients: recipients.length,
    unlicensed_published: unlicensed.length,
  };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createMediaRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const data = await checkLicenceExpiry(
      createRepository(base44),
      createPermissionGuard(base44, user),
      user,
      req,
      new Date().toISOString(),
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});