import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, forbidden, notFound, readBody, validation } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, hasPermission, requirePermission } from "../../shared/authz.ts";
import { auditRow, nowIso } from "../../shared/billing.ts";
import {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  createSupportRepository,
  slaDueAt,
} from "../../shared/support.ts";

/**
 * support_ticketAct — the ticket actions:
 *   customer: resolve, csat
 *   staff:    assign, status, priority
 *
 * Contract: POST /api/v1/support-tickets/{id}/actions
 * Permission: signed_in (owner) · support_tickets.edit (staff)
 */

// ===== LOGIC (portable) =====
export function csatPatch(ticket, input) {
  if (ticket.csat_rating) throw validation("You have already rated this request.");
  const rating = Number(input?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw validation("Choose a rating from 1 to 5.");
  return { csat_rating: rating, csat_comment: String(input?.comment ?? "").slice(0, 600) };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user?.id) throw forbidden("Sign in to continue.");
    const body = await readBody(req);
    const action = String(body?.action ?? "");
    const repo = createSupportRepository(base44);
    const ticket = await repo.getTicket(String(body?.ticket_id ?? ""));
    if (!ticket) throw notFound("That request no longer exists.");

    const account = await repo.findAccountByOwner(user.id);
    const isOwner = Boolean(account && ticket.account_id === account.id);
    const isStaff = await hasPermission(createAuthzRepository(base44), user, "support_tickets", "edit");
    const now = nowIso();

    // Owner actions run first: a staff member who owns the ticket still gets
    // the customer path, never "Unknown action".
    if (action === "resolve" || action === "rate" || action === "csat") {
      if (!isOwner) throw forbidden("This request belongs to another account.");
      if (action === "resolve") {
        const updated = await repo.updateTicket(ticket.id, { status: "resolved", resolved_at: now });
        return Response.json({ ok: true, data: { status: updated.status, csat_rating: updated.csat_rating ?? null } });
      }
      const updated = await repo.updateTicket(ticket.id, csatPatch(ticket, body));
      return Response.json({ ok: true, data: { status: updated.status, csat_rating: updated.csat_rating } });
    }

    if (!isStaff) {
      if (!isOwner) throw forbidden("This request belongs to another account.");
      throw forbidden("Staff access is required.");
    }

    await requirePermission(createAuthzRepository(base44), user, "support_tickets", "edit");

    if (action === "assign") {
      const assignee = String(body?.assigned_to_user_id ?? "");
      if (assignee && !(await repo.getUser(assignee))) throw validation("Choose a staff member.");
      const updated = await repo.updateTicket(ticket.id, { assigned_to_user_id: assignee });
      await repo.createAudit(
        auditRow(user, {
          action: "support_ticket.assigned",
          entity_type: "SupportTicket",
          entity_id: ticket.id,
          before: { assigned_to_user_id: ticket.assigned_to_user_id ?? "" },
          after: { assigned_to_user_id: assignee },
        }),
      );
      return Response.json({ ok: true, data: updated });
    }

    if (action === "status") {
      const status = String(body?.status ?? "");
      if (!TICKET_STATUSES.includes(status)) throw validation("Choose a status.");
      const patch = {
        status,
        ...(status === "resolved" ? { resolved_at: now } : {}),
        ...(status === "closed" ? { closed_at: now } : {}),
      };
      const updated = await repo.updateTicket(ticket.id, patch);
      await repo.createAudit(
        auditRow(user, {
          action: "support_ticket.status_changed",
          entity_type: "SupportTicket",
          entity_id: ticket.id,
          before: { status: ticket.status },
          after: { status },
        }),
      );
      return Response.json({ ok: true, data: updated });
    }

    if (action === "priority") {
      const priority = String(body?.priority ?? "");
      if (!TICKET_PRIORITIES.includes(priority)) throw validation("Choose a priority.");
      const settings = await repo.listSettings();
      const updated = await repo.updateTicket(ticket.id, {
        priority,
        sla_due_at: slaDueAt(ticket.created_date, priority, settings),
      });
      await repo.createAudit(
        auditRow(user, {
          action: "support_ticket.priority_changed",
          entity_type: "SupportTicket",
          entity_id: ticket.id,
          before: { priority: ticket.priority },
          after: { priority },
        }),
      );
      return Response.json({ ok: true, data: updated });
    }

    throw validation("Unknown action.");
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});