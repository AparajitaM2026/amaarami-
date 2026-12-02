import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse } from "../../shared/accounts.ts";
import { createCatalogueRepository, decorateTitles, toInstant } from "../../shared/catalogue.ts";
import { listResult } from "../../shared/list.ts";

/**
 * publishing_queue — titles waiting for review, oldest submission first.
 *
 * Contract: GET /api/v1/admin/publishing/queue → ListResult<Title + submitted_by, submitted_at>
 * Permission: publishing.view
 */

// ===== LOGIC (portable) =====
export async function publishingQueue(repo, guard) {
  await guard("publishing", "view");
  const rows = (await repo.listTitles({ status: "in_review" }, "updated_date", 200)).filter(
    (row) => !row.deleted_at,
  );
  if (!rows.length) return listResult([]);

  const decorated = await decorateTitles(repo, rows);
  const history = await repo.listHistoryForEntities("title", rows.map((row) => row.id));

  const submitted = new Map();
  for (const row of history) {
    if (row.to_status !== "in_review") continue;
    const current = submitted.get(row.entity_id);
    const at = toInstant(row.created_date);
    if (!current || at > current.at) {
      submitted.set(row.entity_id, { at, by: row.changed_by });
    }
  }

  const userIds = [...submitted.values()].map((row) => row.by).filter(Boolean);
  const users = await repo.listUsersByIds(userIds);
  const nameById = new Map(users.map((row) => [row.id, row.full_name || row.email]));

  const items = decorated
    .map((title) => {
      const entry = submitted.get(title.id);
      return {
        ...title,
        submitted_at: entry ? new Date(entry.at).toISOString() : title.updated_date,
        submitted_by: entry ? nameById.get(entry.by) || entry.by : "",
      };
    })
    .sort((left, right) => toInstant(left.submitted_at) - toInstant(right.submitted_at));

  return listResult(items);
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
    const data = await publishingQueue(createRepository(base44), createPermissionGuard(base44, user));
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});