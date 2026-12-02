import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, validation, conflict, notFound } from "../../shared/accounts.ts";
import {
  createCatalogueRepository,
  auditRow,
  CONTENT_STATUSES,
  historyRow,
  normalizeSeasonInput,
  normalizeStatusChange,
} from "../../shared/catalogue.ts";

/**
 * season_upsert — create or edit a season; the number is unique per series.
 * A status change goes through the same transition rules as a title.
 *
 * Contract: PUT /api/v1/admin/seasons → Season
 * Permission: series.edit (+ series.<action> when the status changes)
 */

// ===== LOGIC (portable) =====
export async function upsertSeason(repo, guard, user, input, req) {
  await guard("series", "edit");

  const title = await repo.getTitle(String(input?.title_id ?? ""));
  if (!title || title.deleted_at || title.type !== "series") {
    throw validation("Seasons belong to a series.");
  }
  const fields = normalizeSeasonInput(input);

  const id = String(input?.id ?? "");
  const existing = id ? await repo.getSeason(id) : null;
  if (id && (!existing || existing.title_id !== title.id)) throw notFound("That season no longer exists.");

  const clash = await repo.findSeasonByNumber(title.id, fields.season_number);
  if (clash && clash.id !== existing?.id) {
    throw conflict(`Season ${fields.season_number} already exists on this series.`);
  }

  const currentStatus = existing?.status ?? "draft";
  const requestedStatus = String(input?.status ?? "");
  let nextStatus = currentStatus;
  let transition = null;
  if (requestedStatus && CONTENT_STATUSES.includes(requestedStatus) && requestedStatus !== currentStatus) {
    const normalized = normalizeStatusChange({
      from_status: currentStatus,
      to_status: requestedStatus,
      comment: input?.comment,
    });
    await guard("series", normalized.spec.action);
    nextStatus = requestedStatus;
    transition = normalized;
  }

  const payload = { ...fields, title_id: title.id, status: nextStatus };
  const saved = existing ? await repo.updateSeason(existing.id, payload) : await repo.createSeason(payload);

  if (transition) {
    await repo.createHistory(
      historyRow({
        entity_type: "season",
        entity_id: saved.id,
        from_status: currentStatus,
        to_status: nextStatus,
        changed_by: user?.id,
        comment: transition.comment,
      }),
    );
  }
  await repo.createAudit(
    auditRow(user, req, {
      action: existing ? "catalogue.season.update" : "catalogue.season.create",
      entity_type: "Season",
      entity_id: saved.id,
      before: existing ? { season_number: existing.season_number, status: existing.status } : null,
      after: { season_number: fields.season_number, status: nextStatus },
    }),
  );
  return saved;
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
    const body = await readBody(req);
    const data = await upsertSeason(createRepository(base44), createPermissionGuard(base44, user), user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});