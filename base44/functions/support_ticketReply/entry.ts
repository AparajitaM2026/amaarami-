import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, forbidden, notFound, readBody, validation } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, hasPermission } from "../../shared/authz.ts";
import { nowIso } from "../../shared/billing.ts";
import { notifyAccount } from "../../shared/notifications.ts";
import { createSupportRepository, shouldReopen } from "../../shared/support.ts";

/**
 * support_ticketReply — a public reply or an internal note.
 *
 * A staff reply stamps the first response, sets the ticket to pending_customer
 * (unless it is an internal note) and emails the customer with
 * support.ticket_reply. A customer reply on a resolved ticket inside 7 days
 * reopens it.
 *
 * Contract: POST /api/v1/support-tickets/{id}/messages
 * Permission: signed_in (owner) · support_tickets.edit (staff)
 */

// ===== LOGIC (portable) =====
export function replyPatch({ ticket, isStaff, isInternal, now }) {
  if (isStaff) {
    return {
      last_staff_reply_at: now,
      // Only a public reply is a first response; an internal note is not.
      ...(isInternal || ticket.first_response_at ? {} : { first_response_at: now }),
      ...(isInternal ? {} : { status: "pending_customer", resolved_at: "" }),
    };
  }
  const reopen = shouldReopen(ticket, now);
  return {
    last_customer_reply_at: now,
    status: reopen ? "open" : ["pending_customer", "pending_internal"].includes(ticket.status) ? "open" : ticket.status,
    ...(reopen ? { resolved_at: "" } : {}),
  };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user?.id) throw forbidden("Sign in to reply.");
    const body = await readBody(req);
    const repo = createSupportRepository(base44);
    const ticket = await repo.getTicket(String(body?.ticket_id ?? ""));
    if (!ticket) throw notFound("That request no longer exists.");

    const account = await repo.findAccountByOwner(user.id);
    const isOwner = Boolean(account && ticket.account_id === account.id);
    const isStaff = await hasPermission(createAuthzRepository(base44), user, "support_tickets", "edit");
    if (!isOwner && !isStaff) throw forbidden("This request belongs to another account.");
    if (!isStaff && !isOwner) throw forbidden("Staff access is required.");

    const text = String(body?.body ?? "").trim();
    if (!text) throw validation("Write a reply.");
    if (text.length > 5000) throw validation("Replies are limited to 5000 characters.");
    const isInternal = isStaff && body?.is_internal_note === true;
    const attachments = (Array.isArray(body?.attachments) ? body.attachments : [])
      .map((item) => String(item))
      .filter(Boolean)
      .slice(0, 3);

    if (!isStaff) {
      if (ticket.status === "closed") throw validation("This request is closed. Start a new one.");
      if (ticket.status === "resolved" && !shouldReopen(ticket)) {
        throw validation("This request is closed. Start a new one.");
      }
    }

    const now = nowIso();
    const message = await repo.createTicketMessage({
      ticket_id: ticket.id,
      author_type: isStaff ? "staff" : "customer",
      author_user_id: user.id,
      author_name: user.full_name || user.email || (isStaff ? "Support" : ticket.contact_name),
      body: text,
      is_internal_note: isInternal,
      attachments,
    });
    const patch = replyPatch({ ticket, isStaff, isInternal, now });
    if (isStaff) {
      const requested = String(body?.status ?? "");
      if (!isInternal && ["open", "pending_internal", "resolved", "closed"].includes(requested)) {
        patch.status = requested;
        if (requested === "resolved") patch.resolved_at = now;
        if (requested === "closed") patch.closed_at = now;
      }
    }
    const updated = await repo.updateTicket(ticket.id, patch);

    if (isStaff && !isInternal) {
      await notifyAccount(
        base44,
        ticket.account_id,
        "support.ticket_reply",
        {
          customer_name: ticket.contact_name,
          ticket_number: ticket.ticket_number,
          action_url: `/account/support/${ticket.id}`,
        },
        message.id,
      );
    }

    return Response.json({
      ok: true,
      data: {
        message: {
          id: message.id,
          author_type: message.author_type,
          author_name: message.author_name,
          body: message.body,
          is_internal_note: message.is_internal_note === true,
          attachments: message.attachments ?? [],
          created_at: message.created_date,
        },
        status: updated.status,
      },
    });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});