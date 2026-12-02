import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, hasPermission, requirePermission } from "../../shared/authz.ts";
import { nowIso, toMs } from "../../shared/billing.ts";
import { listResult } from "../../shared/list.ts";
import { listStaffUsers, listUsersByIds } from "../../shared/staff.ts";
import { createSupportRepository, isOverdue, maskEmail } from "../../shared/support.ts";

/**
 * support_ticketsList — the staff inbox: filtered rows, plus the four KPIs above
 * the table (open, overdue, average first response over 30 days, CSAT).
 *
 * Contract: GET /api/v1/admin/support-tickets
 * Permission: support_tickets.view
 */

// ===== LOGIC (portable) =====
export function ticketKpis(tickets, at = nowIso()) {
  const unresolved = tickets.filter((row) => ["open", "pending_customer", "pending_internal"].includes(row.status));
  const overdue = unresolved.filter((row) => isOverdue(row, at)).length;
  const since = toMs(at) - 30 * 24 * 60 * 60 * 1000;
  const responded = tickets.filter(
    (row) => row.first_response_at && toMs(row.first_response_at) >= since,
  );
  const responseHours = responded
    .map((row) => (toMs(row.first_response_at) - toMs(row.created_date)) / (60 * 60 * 1000))
    .filter((value) => Number.isFinite(value) && value >= 0);
  const rated = tickets.filter((row) => Number(row.csat_rating) > 0);
  return {
    open: tickets.filter((row) => ["open", "pending_internal"].includes(row.status)).length,
    unresolved: unresolved.length,
    overdue,
    avg_first_response_hours: responseHours.length
      ? Math.round((responseHours.reduce((sum, value) => sum + value, 0) / responseHours.length) * 10) / 10
      : null,
    csat_average: rated.length
      ? Math.round((rated.reduce((sum, row) => sum + Number(row.csat_rating), 0) / rated.length) * 10) / 10
      : null,
    csat_responses: rated.length,
  };
}

export function filterTickets(tickets, filters, at = nowIso()) {
  const statuses = Array.isArray(filters?.status) && filters.status.length ? filters.status : ["open", "pending_internal"];
  const assignee = String(filters?.assignee ?? "");
  const search = String(filters?.search ?? "").trim().toLowerCase();
  return tickets
    .filter((row) => statuses.includes(row.status))
    .filter((row) => (filters?.category ? row.category === filters.category : true))
    .filter((row) => (filters?.priority ? row.priority === filters.priority : true))
    .filter((row) => {
      if (assignee === "me") return row.assigned_to_user_id === filters?.me;
      if (assignee === "unassigned") return !row.assigned_to_user_id;
      if (assignee) return row.assigned_to_user_id === assignee;
      return true;
    })
    .filter((row) => (filters?.account_id ? row.account_id === String(filters.account_id) : true))
    .filter((row) => (filters?.overdue_only ? isOverdue(row, at) : true))
    .filter((row) =>
      search
        ? [row.subject, row.ticket_number, row.contact_email, row.contact_name]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(search))
        : true,
    )
    .sort((left, right) => {
      const leftDue = left.sla_due_at || "9999";
      const rightDue = right.sla_due_at || "9999";
      return String(leftDue).localeCompare(String(rightDue));
    });
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const authz = createAuthzRepository(base44);
    await requirePermission(authz, user, "support_tickets", "view");
    const repo = createSupportRepository(base44);
    const canReveal = await hasPermission(authz, user, "subscribers", "approve");

    const tickets = await repo.listTickets();
    // Staff come from StaffRoleAssignment joined to User; a failed lookup returns
    // [] and the list still answers (an unknown assignee falls back to its id).
    const staffUsers = await listStaffUsers(base44);
    const staffIds = new Set(staffUsers.map((row) => row.id));
    const otherAssigneeIds = tickets
      .map((row) => row.assigned_to_user_id)
      .filter((id) => id && !staffIds.has(id));
    const extraAssignees = await listUsersByIds(base44, otherAssigneeIds);
    const userById = new Map([...staffUsers, ...extraAssignees].map((row) => [row.id, row]));
    const at = nowIso();
    const rows = filterTickets(tickets, { ...body, me: user?.id }, at);
    const page = Math.max(1, Number(body?.page ?? 1) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(body?.page_size ?? 25) || 25));
    const slice = rows.slice((page - 1) * pageSize, page * pageSize);

    const items = slice.map((row) => ({
      id: row.id,
      ticket_number: row.ticket_number,
      subject: row.subject,
      contact_email: canReveal ? row.contact_email : maskEmail(row.contact_email),
      contact_name: row.contact_name ?? "",
      category: row.category,
      priority: row.priority,
      status: row.status,
      source: row.source,
      assigned_to_user_id: row.assigned_to_user_id ?? "",
      // A name lookup that fails still answers: the id stands in for the name.
      assignee_name: userById.get(row.assigned_to_user_id)?.name ?? row.assigned_to_user_id ?? "",
      sla_due_at: row.sla_due_at ?? "",
      overdue: isOverdue(row, at),
      first_response_at: row.first_response_at ?? "",
      csat_rating: row.csat_rating ?? null,
      created_at: row.created_date,
      updated_at: row.updated_date,
      account_id: row.account_id ?? "",
    }));

    return Response.json({
      ok: true,
      data: {
        ...listResult(items, page, pageSize),
        kpis: ticketKpis(tickets, at),
        assignees: staffUsers,
        can_reveal: canReveal,
      },
    });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});