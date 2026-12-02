import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, forbidden, notFound, readBody } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, hasPermission } from "../../shared/authz.ts";
import { createSupportRepository, shouldReopen } from "../../shared/support.ts";

/**
 * support_ticketGet — one ticket with its conversation. A customer never sees
 * an internal note; staff do.
 *
 * Contract: GET /api/v1/support-tickets/{id}
 * Permission: signed_in (owner) · support_tickets.view (staff)
 */

// ===== LOGIC (portable) =====
export function conversationView(messages, { includeInternal }) {
  return messages
    .filter((row) => includeInternal || row.is_internal_note !== true)
    .map((row) => ({
      id: row.id,
      author_type: row.author_type,
      author_name: row.author_name ?? "",
      body: row.body,
      is_internal_note: row.is_internal_note === true,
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
    const isOwner = Boolean(account && ticket.account_id === account.id);
    const isStaff = await hasPermission(createAuthzRepository(base44), user, "support_tickets", "view");
    if (!isOwner && !isStaff) throw forbidden("This request belongs to another account.");

    const messages = await repo.listTicketMessages(ticket.id);
    const includeInternal = isStaff;
    return Response.json({
      ok: true,
      data: {
        ticket: {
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
          assigned_to_user_id: ticket.assigned_to_user_id ?? "",
          sla_due_at: ticket.sla_due_at ?? "",
          first_response_at: ticket.first_response_at ?? "",
          contact_name: ticket.contact_name,
          contact_email: isStaff ? ticket.contact_email : "",
          account_id: ticket.account_id ?? "",
          context: isStaff ? ticket.context ?? {} : {},
        },
        messages: conversationView(messages, { includeInternal }),
        is_staff: isStaff,
        is_owner: isOwner,
      },
    });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});