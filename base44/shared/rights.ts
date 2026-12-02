/**
 * Licensors, licence windows and availability — portable logic.
 *
 * Availability itself (isTitleAvailable) lives in rightsRules.ts so the
 * subscriber pages of Prompt 6 can reuse the exact same rule.
 */

import { validation, notFound, conflict } from "./authz.ts";
import { auditRow, moduleForType } from "./catalogue.ts";
import {
  LICENCE_WINDOW_STATES,
  daysUntilEnd,
  exclusiveOverlaps,
  isEpisodeAvailable,
  isTitleAvailable,
  normalizeLicenceWindowInput,
  normalizeLicensorInput,
  unlicensedPublished,
  windowState,
} from "./rightsRules.ts";

const MAX_ROWS = 500;

/** English name where there is one, otherwise the original title. */
async function titleNames(repo, titleIds) {
  const ids = [...new Set((titleIds ?? []).filter(Boolean))];
  if (!ids.length) return new Map();
  const [titles, localizations] = await Promise.all([
    repo.listTitles({ id: { $in: ids } }, "-created_date", MAX_ROWS),
    repo.listLocalizationsByTitleIds(ids),
  ]);
  const english = new Map(
    localizations
      .filter((row) => row.language_code === "en")
      .map((row) => [row.title_id, row.name]),
  );
  return new Map(titles.map((row) => [row.id, english.get(row.id) || row.original_title]));
}

function windowView(row, now, titleById, licensorById) {
  return {
    ...row,
    title_name: titleById.get(row.title_id) ?? "",
    licensor_name: licensorById.get(row.licensor_id) ?? "",
    state: windowState(row, now),
    days_left: daysUntilEnd(row, now),
  };
}

export async function listLicensors(repo, guard, input) {
  await guard("rights", "view");
  const search = String(input?.search ?? "").trim();
  const query = search ? { name: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") } } : {};
  const rows = await repo.listLicensors(query, 200);
  const windows = await repo.listLicenceWindows({}, MAX_ROWS);
  const now = new Date().toISOString();
  const items = rows.map((row) => {
    const own = windows.filter((window) => window.licensor_id === row.id);
    return {
      ...row,
      window_count: own.length,
      active_window_count: own.filter((window) => windowState(window, now) === "active").length,
    };
  });
  return { items, total: items.length, page: 1, page_size: items.length };
}

export async function upsertLicensor(repo, guard, user, input, req) {
  const id = String(input?.id ?? "");
  const existing = id ? await repo.getLicensor(id) : null;
  if (id && !existing) throw notFound("That licensor no longer exists.");
  await guard("rights", existing ? "edit" : "create");

  const fields = normalizeLicensorInput(input);
  const duplicate = await repo.findLicensorByName(fields.name);
  if (duplicate && duplicate.id !== existing?.id) {
    throw conflict("Another licensor already uses that name.");
  }

  const saved = existing
    ? await repo.updateLicensor(existing.id, fields)
    : await repo.createLicensor(fields);

  await repo.createAudit(
    auditRow(user, req, {
      action: existing ? "rights.licensor.update" : "rights.licensor.create",
      entity_type: "Licensor",
      entity_id: saved.id,
      before: existing ? { name: existing.name, status: existing.status } : null,
      after: { name: saved.name, status: saved.status },
    }),
  );
  return saved;
}

export async function deleteLicensor(repo, guard, user, input, req) {
  const licensor = await repo.getLicensor(String(input?.id ?? ""));
  if (!licensor) throw notFound("That licensor no longer exists.");
  await guard("rights", "delete");
  const windows = await repo.listWindowsByLicensor(licensor.id);
  if (windows.length) {
    throw conflict("This licensor still has licence windows. Remove them first.");
  }
  await repo.deleteLicensor(licensor.id);
  await repo.createAudit(
    auditRow(user, req, {
      action: "rights.licensor.delete",
      entity_type: "Licensor",
      entity_id: licensor.id,
      before: licensor,
    }),
  );
  return { id: licensor.id };
}

export async function listLicenceWindows(repo, guard, input) {
  await guard("rights", "view");
  const query = {};
  if (input?.title_id) query.title_id = String(input.title_id);
  if (input?.licensor_id) query.licensor_id = String(input.licensor_id);

  const rows = await repo.listLicenceWindows(query, MAX_ROWS);
  const now = new Date().toISOString();
  const [titleById, licensors] = await Promise.all([
    titleNames(repo, rows.map((row) => row.title_id)),
    repo.listLicensors({}, 200),
  ]);
  const licensorById = new Map(licensors.map((row) => [row.id, row.name]));

  const wantedStatus = String(input?.status ?? "");
  const wantedCountry = String(input?.country ?? "").trim().toUpperCase();

  let items = rows.map((row) => windowView(row, now, titleById, licensorById));
  if (LICENCE_WINDOW_STATES.includes(wantedStatus)) {
    items = items.filter((row) => row.state === wantedStatus);
  }
  if (wantedStatus === "expiring") {
    items = items.filter((row) => row.state === "active" && row.days_left <= 30);
  }
  if (wantedCountry) {
    items = items.filter(
      (row) => !(row.territories ?? []).length || row.territories.includes(wantedCountry),
    );
  }
  return { items, total: items.length, page: 1, page_size: items.length };
}

export async function upsertLicenceWindow(repo, guard, user, input, req) {
  const id = String(input?.id ?? "");
  const existing = id ? await repo.getLicenceWindow(id) : null;
  if (id && !existing) throw notFound("That licence window no longer exists.");
  await guard("rights", existing ? "edit" : "create");

  const fields = normalizeLicenceWindowInput(input);
  const title = await repo.getTitle(fields.title_id);
  if (!title || title.deleted_at) throw validation("Choose a title for this window.");
  if (fields.licensor_id) {
    const licensor = await repo.getLicensor(fields.licensor_id);
    if (!licensor) throw validation("That licensor no longer exists.");
  }

  const siblings = await repo.listLicenceWindowsByTitle(fields.title_id);
  const warnings = exclusiveOverlaps(
    siblings.filter((row) => row.id !== existing?.id),
    { ...fields, id: existing?.id ?? "" },
  ).map((row) => ({
    licence_window_id: row.id,
    start_at: row.start_at,
    end_at: row.end_at,
    territories: row.territories ?? [],
  }));

  const saved = existing
    ? await repo.updateLicenceWindow(existing.id, fields)
    : await repo.createLicenceWindow(fields);

  await repo.createAudit(
    auditRow(user, req, {
      action: existing ? "rights.window.update" : "rights.window.create",
      entity_type: "LicenceWindow",
      entity_id: saved.id,
      before: existing
        ? { start_at: existing.start_at, end_at: existing.end_at, territories: existing.territories }
        : null,
      after: { start_at: saved.start_at, end_at: saved.end_at, territories: saved.territories },
    }),
  );

  return { window: saved, warnings };
}

export async function deleteLicenceWindow(repo, guard, user, input, req) {
  const window = await repo.getLicenceWindow(String(input?.id ?? ""));
  if (!window) throw notFound("That licence window no longer exists.");
  await guard("rights", "delete");
  await repo.deleteLicenceWindow(window.id);
  await repo.createAudit(
    auditRow(user, req, {
      action: "rights.window.delete",
      entity_type: "LicenceWindow",
      entity_id: window.id,
      before: window,
    }),
  );
  return { id: window.id };
}

export async function listUnlicensedPublished(repo, guard) {
  await guard("rights", "view");
  const titles = await repo.listTitles({ status: "published" }, "-updated_date", MAX_ROWS);
  const windows = await repo.listLicenceWindowsByTitleIds(titles.map((row) => row.id));
  const rows = unlicensedPublished(titles, windows);
  const nameById = await titleNames(repo, rows.map((row) => row.id));
  const items = rows.map((row) => ({
    id: row.id,
    title_id: row.id,
    name: nameById.get(row.id) || row.original_title,
    original_title: row.original_title,
    type: row.type,
    status: row.status,
    publish_at: row.publish_at,
    updated_date: row.updated_date,
  }));
  return { items, total: items.length, page: 1, page_size: items.length };
}

/** The "Check availability" tester the Rights tab runs. */
export async function checkAvailability(repo, guard, input) {
  const title = await repo.getTitle(String(input?.title_id ?? ""));
  if (!title || title.deleted_at) throw notFound("That title no longer exists.");
  await guard(moduleForType(title.type), "view");

  const country = String(input?.country ?? "").trim().toUpperCase();
  const planTier = Number(input?.plan_tier ?? 1) || 1;
  const at = String(input?.at ?? "").trim() || new Date().toISOString();

  const [windows, episodes] = await Promise.all([
    repo.listLicenceWindowsByTitle(title.id),
    repo.listEpisodesByTitle(title.id),
  ]);
  const result = isTitleAvailable(title, windows, country, planTier, at);
  const episodeChecks = episodes.map((episode) => ({
    id: episode.id,
    name: episode.name,
    ...isEpisodeAvailable(episode, at),
  }));

  return {
    title_id: title.id,
    country,
    plan_tier: planTier,
    at,
    available: result.available,
    reasons: result.reasons,
    windows_considered: windows.length,
    episodes_total: episodeChecks.length,
    episodes_available: episodeChecks.filter((row) => row.available).length,
    episodes: episodeChecks.slice(0, 20),
  };
}

export default listLicenceWindows;