import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, forbidden, notFound, readBody } from "../../shared/accounts.ts";
import { createSupportRepository, shouldReopen } from "../../shared/support.ts";

/**
 * support_ticketGetMine — one ticket with its conversation, in CUSTOMER mode.
 *
 * This handler has no staff mode: being staff or Super Admin cannot widen it.
 * It only returns a ticket owned by the caller's account, it always drops
 * messages with is_internal_note = true, and it never returns assignee or SLA
 * data.
 *
 * Contract: GET /api/v1/me/support-tickets/{id}
 * Permission: signed_in (owner)
 */

// ===== LOGIC (portable) =====
export function customerTicketView(ticket) {
  return {
    id: ticket.id,
    ticket_number: ticket.ticket_number,
    subject: ticket.subject,
    category: ticket.category,
    status: ticket.status,
    priority: ticket.priority,
    created_at: ticket.created_date,
    updated_at: ticket.updated_date,
    resolved_at: ticket.resolved_at ?? "",
    closed_at: ticket.closed_at ?? "",
    csat_rating: ticket.csat_rating ?? null,
    csat_comment: ticket.csat_comment ?? "",
    can_reopen: shouldReopen(ticket),
    contact_name: ticket.contact_name ?? "",
  };
}

/** Customer conversation: internal notes are removed, not hidden in the UI. */
export function customerConversation(messages) {
  return messages
    .filter((row) => row.is_internal_note !== true)
    .map((row) => ({
      id: row.id,
      author_type: row.author_type,
      author_name: row.author_name ?? "",
      body: row.body,
      is_internal_note: false,
      attachments: row.attachments ?? [],
      created_at: row.created_date,
    }));
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user?.id) throw forbidden("Sign in to continue.");
    const body = await readBody(req);
    const id = String(body?.id ?? "");
    const repo = createSupportRepository(base44);
    const ticket = id ? await repo.getTicket(id) : null;
    if (!ticket) throw notFound("That request no longer exists.");

    const account = await repo.findAccountByOwner(user.id);
    if (!account || ticket.account_id !== account.id) {
      throw notFound("That request no longer exists.");
    }

    const messages = await repo.listTicketMessages(ticket.id);
    return Response.json({
      ok: true,
      data: {
        ticket: customerTicketView(ticket),
        messages: customerConversation(messages),
      },
    });
  } catch (error) {
    return failureResponse(error);
  }
});