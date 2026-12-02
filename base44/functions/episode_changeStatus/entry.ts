import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, notFound } from "../../shared/accounts.ts";
import {
  createCatalogueRepository,
  auditRow,
  historyRow,
  normalizeStatusChange,
} from "../../shared/catalogue.ts";

/**
 * episode_changeStatus — move one episode through the content workflow.
 *
 * Contract: POST /api/v1/admin/episodes/{id}/status → Episode
 * Permission: series.<action>, action from the transition
 */

// ===== LOGIC (portable) =====
export async function changeEpisodeStatus(repo, guard, user, input, req) {
  const episode = await repo.getEpisode(String(input?.id ?? ""));
  if (!episode) throw notFound("That episode no longer exists.");

  const { spec, comment } = normalizeStatusChange({
    from_status: episode.status ?? "draft",
    to_status: String(input?.to_status ?? ""),
    comment: input?.comment,
  });
  await guard("series", spec.action);

  const saved = await repo.updateEpisode(episode.id, { status: input.to_status });
  await repo.createHistory(
    historyRow({
      entity_type: "episode",
      entity_id: episode.id,
      from_status: episode.status ?? "draft",
      to_status: input.to_status,
      changed_by: user?.id,
      comment,
    }),
  );
  await repo.createAudit(
    auditRow(user, req, {
      action: "catalogue.episode.status",
      entity_type: "Episode",
      entity_id: episode.id,
      before: { status: episode.status ?? "draft" },
      after: { status: input.to_status, comment },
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
    const data = await changeEpisodeStatus(
      createRepository(base44),
      createPermissionGuard(base44, user),
      user,
      body,
      req,
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});