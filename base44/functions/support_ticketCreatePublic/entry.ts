import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, rateLimited, readBody, validation } from "../../shared/accounts.ts";
import { nowIso, toMs } from "../../shared/billing.ts";
import { notifyAccount } from "../../shared/notifications.ts";
import {
  PUBLIC_HOURLY_LIMIT,
  createSupportRepository,
  createTicketAndMessage,
  normalizeTicketInput,
} from "../../shared/support.ts";

/**
 * support_ticketCreatePublic — the signed-out contact form. Rate limited to 3
 * per hour per email address and per IP; the IP is only ever stored as a hash.
 *
 * Contract: POST /api/v1/public/support-tickets
 * Permission: public
 */

// ===== LOGIC (portable) =====
export function hourlyCounts(tickets, { email, ipHash, at = nowIso() }) {
  const since = toMs(at) - 60 * 60 * 1000;
  const recent = tickets.filter((row) => toMs(row.created_date) >= since);
  return {
    byEmail: recent.filter((row) => String(row.contact_email ?? "").toLowerCase() === email).length,
    byIp: ipHash ? recent.filter((row) => row.request_ip_hash === ipHash).length : 0,
  };
}

export function assertPublicRate(counts) {
  if (counts.byEmail >= PUBLIC_HOURLY_LIMIT || counts.byIp >= PUBLIC_HOURLY_LIMIT) {
    throw rateLimited(
      `You have sent ${PUBLIC_HOURLY_LIMIT} requests this hour. Please try again later, or sign in to reply on an existing request.`,
    );
  }
}

export async function hashIp(value, salt) {
  const data = new TextEncoder().encode(`${salt}:${value}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, 64);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const repo = createSupportRepository(base44);
    const input = normalizeTicketInput(body, { signedIn: false });

    const forwarded = req.headers.get("x-forwarded-for") ?? req.headers.get("cf-connecting-ip") ?? "";
    const ip = forwarded.split(",")[0].trim();
    const ipHash = ip ? await hashIp(ip, "support-public-form") : "";

    const tickets = await repo.listTickets();
    assertPublicRate(hourlyCounts(tickets, { email: input.contact_email, ipHash }));

    const account = user?.id ? await repo.findAccountByOwner(user.id) : null;
    const { ticket } = await createTicketAndMessage(repo, {
      account,
      user,
      input,
      source: account ? "help_centre" : "public_form",
      ipHash,
      requesterUserId: user?.id ?? "",
    });

    if (account) {
      await notifyAccount(
        base44,
        account.id,
        "support.ticket_received",
        {
          customer_name: ticket.contact_name,
          ticket_number: ticket.ticket_number,
          action_url: `/account/support/${ticket.id}`,
        },
        ticket.id,
      );
    }

    return Response.json({
      ok: true,
      data: {
        ticket_number: ticket.ticket_number,
        ticket_id: ticket.id,
        account_linked: Boolean(account),
      },
    });
  } catch (error) {
    return failureResponse(error);
  }
});