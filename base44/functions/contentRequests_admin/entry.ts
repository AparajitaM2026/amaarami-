import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody, validation } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { auditRow } from "../../shared/billing.ts";
import { notifyAccount } from "../../shared/notifications.ts";
import {
  CONTENT_REQUEST_STATUSES,
  createContentRequestRepository,
  requestView,
} from "../../shared/contentRequests.ts";
import { listResult } from "../../shared/list.ts";

/**
 * contentRequests_admin — the queue of requested titles: change status, add a
 * note, link a published title (which notifies the voters) and merge duplicates.
 *
 * Contract: /api/v1/admin/content-requests
 * Permission: content_requests.view · content_requests.edit
 */

// ===== LOGIC (portable) =====
export async function mergeRequests(repo, source, target) {
  const sourceVotes = await repo.listVotesByRequest(source.id);
  const targetVotes = await repo.listVotesByRequest(target.id);
  const held = new Set(targetVotes.map((row) => row.account_id));
  for (const vote of sourceVotes) {
    if (held.has(vote.account_id)) {
      await repo.deleteVote(vote.id);
      continue;
    }
    await repo.updateVote(vote.id, { content_request_id: target.id });
    held.add(vote.account_id);
  }
  const updated = await repo.updateRequest(target.id, {
    vote_count: held.size,
  });
  await repo.deleteRequest(source.id);
  return updated;
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const action = String(body?.action ?? "list");
    const authz = createAuthzRepository(base44);
    const repo = createContentRequestRepository(base44);

    if (action === "list") {
      await requirePermission(authz, user, "content_requests", "view");
      const rows = await repo.listRequests();
      const status = String(body?.status ?? "");
      const search = String(body?.search ?? "").trim().toLowerCase();
      const filtered = rows
        .filter((row) => (status ? row.status === status : true))
        .filter((row) =>
          search ? String(row.requested_title ?? "").toLowerCase().includes(search) : true,
        )
        .sort((left, right) => Number(right.vote_count ?? 0) - Number(left.vote_count ?? 0));
      const titles = {};
      for (const row of filtered) {
        if (row.linked_title_id) titles[row.id] = await repo.getTitle(row.linked_title_id);
      }
      return Response.json({
        ok: true,
        data: listResult(filtered.map((row) => requestView(row, { linkedTitle: titles[row.id] ?? null }))),
      });
    }

    if (action === "update") {
      await requirePermission(authz, user, "content_requests", "edit");
      const request = await repo.getRequest(String(body?.id ?? ""));
      if (!request) throw notFound("That request no longer exists.");

      if (body?.merge_into_id) {
        const target = await repo.getRequest(String(body.merge_into_id));
        if (!target) throw notFound("The request to merge into no longer exists.");
        if (target.id === request.id) throw validation("Choose a different request.");
        const merged = await mergeRequests(repo, request, target);
        await repo.createAudit(
          auditRow(user, {
            action: "content_request.merged",
            entity_type: "ContentRequest",
            entity_id: target.id,
            before: { source: request.requested_title, votes: request.vote_count },
            after: { target: target.requested_title, votes: merged.vote_count },
          }),
        );
        return Response.json({ ok: true, data: merged });
      }

      const patch = {};
      if (body?.status !== undefined) {
        const status = String(body.status);
        if (!CONTENT_REQUEST_STATUSES.includes(status)) throw validation("Choose a status.");
        patch.status = status;
      }
      if (body?.admin_note !== undefined) {
        patch.admin_note = String(body.admin_note ?? "").slice(0, 600);
      }
      if (body?.linked_title_id !== undefined) {
        const titleId = String(body.linked_title_id ?? "");
        if (titleId && !(await repo.getTitle(titleId))) throw validation("Choose an existing title.");
        patch.linked_title_id = titleId;
      }
      const updated = await repo.updateRequest(request.id, patch);
      await repo.createAudit(
        auditRow(user, {
          action: "content_request.updated",
          entity_type: "ContentRequest",
          entity_id: request.id,
          before: { status: request.status, linked_title_id: request.linked_title_id ?? "" },
          after: { status: updated.status, linked_title_id: updated.linked_title_id ?? "" },
        }),
      );

      if (updated.status === "added" && updated.linked_title_id) {
        const title = await repo.getTitle(updated.linked_title_id);
        if (title?.status === "published") {
          const votes = await repo.listVotesByRequest(updated.id);
          for (const vote of votes) {
            await notifyAccount(
              base44,
              vote.account_id,
              "content.request_added",
              { title_name: title.original_title, action_url: `/title/${title.slug}` },
              updated.id,
            );
          }
        }
      }

      return Response.json({ ok: true, data: requestView(updated) });
    }

    throw validation("Unknown action.");
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});