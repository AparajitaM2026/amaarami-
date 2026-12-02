import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { listResult } from "../../shared/list.ts";
import {
  authzFailure,
  createAuthzRepository,
  requirePermission,
} from "../../shared/authz.ts";

/**
 * devMailbox_list — every simulated email and SMS, newest first.
 *
 * Contract: GET /api/v1/dev/mailbox?channel=&recipient= → OutboundMessage[] (50)
 * Permission: admin only (temporary check until P04).
 */

// ===== LOGIC (portable) =====
export const PAGE_SIZE = 50;

export function buildMailboxQuery(filters) {
  const query = {};
  const channel = String(filters?.channel ?? "").trim();
  const recipient = String(filters?.recipient ?? "").trim();
  if (channel) query.channel = channel;
  if (recipient) query.recipient = recipient;
  return query;
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const messages = base44.asServiceRole.entities.OutboundMessage;
  return {
    async list(query) {
      return messages.filter(query, "-created_date", PAGE_SIZE);
    },
  };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // AUTHZ v1
    const user = await base44.auth.me().catch(() => null);
    try {
      await requirePermission(createAuthzRepository(base44), user, "dev_mailbox", "view");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }

    const url = new URL(req.url);
    const body = await req.json().catch(() => ({}));
    const filters = {
      channel: body?.channel ?? url.searchParams.get("channel"),
      recipient: body?.recipient ?? url.searchParams.get("recipient"),
    };

    const rows = await createRepository(base44).list(buildMailboxQuery(filters));
    return Response.json({ ok: true, data: listResult(rows, 1, PAGE_SIZE) });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not load the dev mailbox." },
      },
      { status: 500 },
    );
  }
});