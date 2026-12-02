import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, forbidden, readBody, validation } from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";
import {
  createContentRequestRepository,
  normalizeRequestInput,
  overRequestLimit,
  requestView,
} from "../../shared/contentRequests.ts";
import { createSupportRepository } from "../../shared/support.ts";

/**
 * content_requests — a subscriber asks for a title. The same title asked twice
 * is one request with two votes; the asker is told "others asked for this too".
 *
 * Contract: /api/v1/me/content-requests
 * Permission: signed_in
 */

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user?.id) throw forbidden("Sign in to request a title.");
    const body = await readBody(req);
    const action = String(body?.action ?? "mine");
    const support = createSupportRepository(base44);
    const account = await support.findAccountByOwner(user.id);
    if (!account) throw forbidden("No account is linked to this sign-in.");
    const repo = createContentRequestRepository(base44);

    if (action === "mine") {
      const rows = await repo.listRequestsByAccount(account.id);
      const titles = {};
      for (const row of rows) {
        if (row.linked_title_id) titles[row.id] = await repo.getTitle(row.linked_title_id);
      }
      const items = rows.map((row) => requestView(row, { voted: true, linkedTitle: titles[row.id] ?? null }));
      return Response.json({ ok: true, data: listResult(items) });
    }

    if (action === "create") {
      const input = normalizeRequestInput(body);
      const existing = await repo.findRequestByKey(input.normalised_key);

      if (existing) {
        const vote = await repo.findVote(existing.id, account.id);
        if (vote) {
          return Response.json({
            ok: true,
            data: {
              deduped: true,
              already_voted: true,
              request_id: existing.id,
              vote_count: existing.vote_count ?? 1,
              status: existing.status,
            },
          });
        }
        await repo.createVote({ content_request_id: existing.id, account_id: account.id });
        const updated = await repo.updateRequest(existing.id, {
          vote_count: Number(existing.vote_count ?? 1) + 1,
        });
        return Response.json({
          ok: true,
          data: {
            deduped: true,
            already_voted: false,
            request_id: updated.id,
            vote_count: updated.vote_count,
            status: updated.status,
          },
        });
      }

      const mine = await repo.listRequestsByAccount(account.id);
      if (overRequestLimit(mine, account.id)) {
        throw validation("You have made 10 requests in the last 30 days. Please try again later.");
      }

      const request = await repo.createRequest({
        ...input,
        status: "new",
        vote_count: 1,
        requested_by_account_id: account.id,
      });
      await repo.createVote({ content_request_id: request.id, account_id: account.id });
      return Response.json({
        ok: true,
        data: { deduped: false, request_id: request.id, vote_count: 1, status: request.status },
      });
    }

    throw validation("Unknown action.");
  } catch (error) {
    return failureResponse(error);
  }
});