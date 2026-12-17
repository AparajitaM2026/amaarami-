import crypto from "crypto";
import { prisma } from "../lib/prisma.js";
import { adminStore } from "../lib/adminStore.js";
import { isAuthorizedSuperAdmin } from "../lib/auth.js";
import { sendSupportReplyEmail, sendNewTicketEmail } from "../lib/email.js";
import { HandlerError, invalid, list, missing, paged, text } from "../lib/handlers.js";

/**
 * Support tickets: the two contact forms, the customer's own conversation and
 * the staff inbox. Kept in the admin store as `support_tickets`, newest first,
 * each with its messages.
 */
const CATEGORIES = ["billing", "playback", "account", "content", "technical", "other"];
const STATUSES = ["open", "pending_customer", "pending_internal", "resolved", "closed"];
const OPEN_STATUSES = new Set(["open", "pending_customer", "pending_internal"]);
const SLA_HOURS = { urgent: 4, high: 8, normal: 24, low: 48 };
const HOUR = 60 * 60 * 1000;
const REOPEN_DAYS = 7;
const MAX_PER_HOUR = 5;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const tickets = () => adminStore.get("support_tickets");
const now = () => new Date().toISOString();

const isOverdue = (ticket) =>
  ticket.status === "open" && !ticket.first_response_at && new Date(ticket.sla_due_at) < new Date();

const canReopen = (ticket) =>
  ticket.status === "resolved" &&
  Date.now() - new Date(ticket.resolved_at || 0).getTime() < REOPEN_DAYS * 24 * HOUR;

/** A ticket without its messages, as both sides read it. */
function shape({ messages, ...ticket }, names = new Map()) {
  return {
    ...ticket,
    last_update_at: ticket.updated_at,
    awaiting_customer: ticket.status === "pending_customer",
    can_reopen: canReopen(ticket),
    overdue: isOverdue(ticket),
    assignee_name: names.get(ticket.assigned_to_user_id) || "",
  };
}

/** What the customer may see: no staff ids, no internal notes. */
function shapeForCustomer(ticket) {
  const { assigned_to_user_id, assignee_name, context, overdue, sla_due_at, ...rest } = shape(ticket);
  return rest;
}

function findTicket(id) {
  const ticket = tickets().find((row) => row.id === id);
  if (!ticket) throw missing("That ticket does not exist.");
  return ticket;
}

const ownsTicket = (ticket, user) => Boolean(user) && ticket.user_id === user.id;

/** The caller's own ticket. Someone else's answers as if it did not exist. */
function ownTicket(id, request) {
  const ticket = findTicket(id);
  if (!ownsTicket(ticket, request.user)) throw missing("That ticket does not exist.");
  return ticket;
}

function save(ticket) {
  ticket.updated_at = now();
  adminStore.set(
    "support_tickets",
    tickets().map((row) => (row.id === ticket.id ? ticket : row)),
  );
  return ticket;
}

const attachmentsOf = (value) =>
  (Array.isArray(value) ? value : []).filter((uri) => /^https:\/\/\S+$/i.test(String(uri))).slice(0, 3);

const message = (author_type, author_name, payload, extra = {}) => {
  const body = text(payload.body, 5000);
  if (!body) throw invalid("Write a message first.");
  return {
    id: crypto.randomUUID(),
    author_type,
    author_name,
    body,
    is_internal_note: false,
    attachments: attachmentsOf(payload.attachments),
    created_at: now(),
    ...extra,
  };
};

/* At most five new tickets an hour from one person. */
const recent = new Map();
function limitRate(keys) {
  const since = Date.now() - HOUR;
  for (const [key, times] of recent) if (times.at(-1) < since) recent.delete(key);
  for (const key of keys) {
    const times = (recent.get(key) || []).filter((time) => time > since);
    if (times.length >= MAX_PER_HOUR) {
      throw new HandlerError(429, "rate_limited", "You have sent several messages already. Please try again in an hour.");
    }
  }
  for (const key of keys) recent.set(key, [...(recent.get(key) || []), Date.now()]);
}

function nextNumber() {
  const highest = Math.max(1000, ...tickets().map((row) => Number(row.ticket_number?.replace(/\D/g, "")) || 0));
  return `AMA-${highest + 1}`;
}

/** What support sees beside the ticket. */
const contextOf = (user) => ({ country: user?.country || "", market: user?.market_code || "" });

async function createTicket(payload, request) {
  const user = request.user ? await prisma.user.findUnique({ where: { id: request.user.id } }) : null;
  const contact_email = text(payload.contact_email || user?.email, 200).toLowerCase();
  const body = text(payload.message ?? payload.body, 5000);
  const subject = text(payload.subject, 200);
  if (!EMAIL_PATTERN.test(contact_email)) throw invalid("Enter a valid email address.");
  if (!subject || !body) throw invalid("Write a subject and a message.");
  limitRate([`email:${contact_email}`, ...(user ? [`user:${user.id}`] : [])]);

  const created_at = now();
  const contact_name = text(payload.contact_name, 120);
  const ticket = {
    id: crypto.randomUUID(),
    ticket_number: nextNumber(),
    subject,
    category: CATEGORIES.includes(payload.category) ? payload.category : "other",
    status: "open",
    priority: "normal",
    contact_name,
    contact_email,
    user_id: user?.id || null,
    account_id: user?.account_id || null,
    assigned_to_user_id: "",
    sla_due_at: new Date(Date.now() + SLA_HOURS.normal * HOUR).toISOString(),
    first_response_at: null,
    resolved_at: null,
    csat_rating: null,
    created_at,
    updated_at: created_at,
    context: contextOf(user),
    messages: [message("customer", contact_name, { body, attachments: payload.attachments })],
  };
  adminStore.set("support_tickets", [ticket, ...tickets()]);
  sendNewTicketEmail(ticket).catch(() => {});
  return { id: ticket.id, ticket_number: ticket.ticket_number, ticket: shapeForCustomer(ticket) };
}

function setStatus(ticket, status) {
  if (!STATUSES.includes(status)) throw invalid("That status is not available.");
  if (status === "resolved" && ticket.status !== "resolved") ticket.resolved_at = now();
  if (OPEN_STATUSES.has(status)) ticket.resolved_at = null;
  ticket.status = status;
}

const staffAccounts = () =>
  prisma.user.findMany({
    where: { role: "admin", user_type: "staff", status: "active" },
    select: { id: true, email: true },
    orderBy: { email: "asc" },
  });

const average = (values) =>
  values.length ? Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10 : null;

const STAFF_ACTIONS = new Set(["assign", "status", "priority"]);

export const supportHandlers = {
  support_ticketCreate: createTicket,
  support_ticketCreatePublic: createTicket,

  support_ticketsMine: (_payload, request) =>
    list(tickets().filter((row) => ownsTicket(row, request.user)).map(shapeForCustomer)),

  support_ticketGetMine({ id }, request) {
    const ticket = ownTicket(id, request);
    return { ticket: shapeForCustomer(ticket), messages: ticket.messages.filter((row) => !row.is_internal_note) };
  },

  async support_ticketGet({ id }) {
    const ticket = findTicket(id);
    const names = new Map((await staffAccounts()).map((row) => [row.id, row.email]));
    return { ticket: shape(ticket, names), messages: ticket.messages };
  },

  /** Staff only (the access list does not name it). */
  async support_ticketsList(filters) {
    const staff = await staffAccounts();
    const names = new Map(staff.map((row) => [row.id, row.email]));
    const all = tickets();
    const statuses = Array.isArray(filters.status) ? filters.status : [filters.status].filter(Boolean);
    const needle = text(filters.search, 100).toLowerCase();
    const rows = all.filter(
      (row) =>
        (!statuses.length || statuses.includes(row.status)) &&
        (!filters.category || row.category === filters.category) &&
        (!filters.priority || row.priority === filters.priority) &&
        (!filters.account_id || row.account_id === filters.account_id) &&
        (!filters.assignee ||
          (filters.assignee === "unassigned" ? !row.assigned_to_user_id : row.assigned_to_user_id === filters.assignee)) &&
        (!filters.overdue_only || isOverdue(row)) &&
        (!needle ||
          [row.ticket_number, row.subject, row.contact_email, row.contact_name].some((value) =>
            String(value || "").toLowerCase().includes(needle),
          )),
    );
    const answered = all.filter((row) => row.first_response_at);
    const rated = all.filter((row) => row.csat_rating);
    return {
      ...paged(rows.map((row) => shape(row, names)), filters),
      assignees: staff.map((row) => ({ id: row.id, name: row.email })),
      kpis: {
        open: all.filter((row) => OPEN_STATUSES.has(row.status)).length,
        overdue: all.filter(isOverdue).length,
        avg_first_response_hours: average(
          answered.map((row) => (new Date(row.first_response_at) - new Date(row.created_at)) / HOUR),
        ),
        csat_average: average(rated.map((row) => row.csat_rating)),
        csat_responses: rated.length,
      },
    };
  },

  async support_ticketReply(payload, request) {
    // Only the staff screen sends is_internal_note, so an admin can still write
    // to support from their own account page.
    const asStaff = payload.is_internal_note !== undefined && (await isAuthorizedSuperAdmin(request.user));
    if (!asStaff) {
      const ticket = ownTicket(payload.ticket_id, request);
      if (ticket.status === "closed" || (ticket.status === "resolved" && !canReopen(ticket))) {
        throw invalid("This ticket is closed. Please open a new one.");
      }
      ticket.messages = [...ticket.messages, message("customer", ticket.contact_name, payload)];
      setStatus(ticket, "open");
      return { ticket: shapeForCustomer(save(ticket)) };
    }

    const ticket = findTicket(payload.ticket_id);
    const internal = payload.is_internal_note === true;
    const entry = message("staff", "AmaarAmi Support", payload, { is_internal_note: internal, staff_email: request.user.email });
    if (internal) entry.author_name = request.user.email;
    ticket.messages = [...ticket.messages, entry];
    let emailed = false;
    if (!internal) {
      ticket.first_response_at ||= entry.created_at;
      setStatus(ticket, payload.status || "pending_customer");
      emailed = (await sendSupportReplyEmail(ticket, entry.body)).ok;
      entry.emailed = emailed;
    }
    save(ticket);
    adminStore.addAudit(request.user.email, internal ? "support.note" : "support.reply", "support_tickets", {
      ticket_id: ticket.id,
      ticket_number: ticket.ticket_number,
    });
    return { ticket: shape(ticket), emailed };
  },

  async support_ticketAct(payload, request) {
    const { action } = payload;
    if (!STAFF_ACTIONS.has(action)) {
      const ticket = ownTicket(payload.ticket_id, request);
      if (action === "resolve") {
        setStatus(ticket, "resolved");
      } else if (action === "rate") {
        const rating = Number(payload.rating);
        if (!(rating >= 1 && rating <= 5)) throw invalid("Choose one to five stars.");
        ticket.csat_rating = Math.round(rating);
        ticket.csat_comment = text(payload.comment, 1000);
      } else {
        throw invalid("That action is not available.");
      }
      return { ticket: shapeForCustomer(save(ticket)) };
    }

    if (!(await isAuthorizedSuperAdmin(request.user))) {
      throw new HandlerError(403, "forbidden", "Super admin access required.");
    }
    const ticket = findTicket(payload.ticket_id);
    if (action === "assign") {
      ticket.assigned_to_user_id = text(payload.assigned_to_user_id, 60);
    } else if (action === "status") {
      setStatus(ticket, payload.status);
    } else {
      if (!SLA_HOURS[payload.priority]) throw invalid("That priority is not available.");
      ticket.priority = payload.priority;
      ticket.sla_due_at = new Date(
        new Date(ticket.created_at).getTime() + SLA_HOURS[payload.priority] * HOUR,
      ).toISOString();
    }
    save(ticket);
    adminStore.addAudit(request.user.email, `support.${action}`, "support_tickets", {
      ticket_id: ticket.id,
      ticket_number: ticket.ticket_number,
      value: payload.status || payload.priority || payload.assigned_to_user_id || "",
    });
    return { ticket: shape(ticket) };
  },
};

/** For the dashboard. */
export const openTicketCount = () => tickets().filter((row) => OPEN_STATUSES.has(row.status)).length;
