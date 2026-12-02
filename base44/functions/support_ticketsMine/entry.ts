import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, forbidden, readBody } from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";
import { createSupportRepository } from "../../shared/support.ts";

/**
 * support_ticketsMine — the signed-in customer's own requests.
 *
 * Contract: GET /api/v1/me/support-tickets
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export function myTicketView(ticket, messages) {
  const last = messages[messages.length - 1] ?? null;
  return {
    id: ticket.id,
    ticket_number: ticket.ticket_number,
    subject: ticket.subject,
    category: ticket.category,
    status: ticket.status,
    created_at: ticket.created_date,
    updated_at: ticket.updated_date,
    last_update_at: last?.created_date ?? ticket.updated_date,
    last_author_type: last?.author_type ?? "",
    awaiting_customer: ticket.status === "pending_customer",
    csat_rating: ticket.csat_rating ?? null,
    resolved_at: ticket.resolved_at ?? "",
  };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user?.id) throw forbidden("Sign in to see your requests.");
    await readBody(req);
    const repo = createSupportRepository(base44);
    const account = await repo.findAccountByOwner(user.id);
    if (!account) return Response.json({ ok: true, data: listResult([]) });
    const tickets = await repo.listTicketsByAccount(account.id);
    const rows = [];
    for (const ticket of tickets) {
      const messages = await repo.listTicketMessages(ticket.id);
      rows.push(myTicketView(ticket, messages.filter((row) => row.is_internal_note !== true)));
    }
    rows.sort((left, right) => String(right.last_update_at).localeCompare(String(left.last_update_at)));
    return Response.json({ ok: true, data: listResult(rows) });
  } catch (error) {
    return failureResponse(error);
  }
});