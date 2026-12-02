import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, forbidden, readBody, validation } from "../../shared/accounts.ts";
import { notifyAccount } from "../../shared/notifications.ts";
import {
  createSupportRepository,
  createTicketAndMessage,
  normalizeTicketInput,
  withinDailyLimit,
} from "../../shared/support.ts";

/**
 * support_ticketCreate — a signed-in customer files a ticket. The context block
 * (plan, market, country, device, last playback error) is captured here from
 * our own records, never from the request.
 *
 * Contract: POST /api/v1/me/support-tickets
 * Permission: signed_in
 */

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user?.id) throw forbidden("Sign in to contact support.");
    const body = await readBody(req);
    const repo = createSupportRepository(base44);
    const account = await repo.findAccountByOwner(user.id);
    if (!account) throw forbidden("No account is linked to this sign-in.");
    const input = normalizeTicketInput(body, { signedIn: true });

    const tickets = await repo.listTicketsByAccount(account.id);
    if (!withinDailyLimit(tickets, account.id)) {
      throw validation("You have opened 5 requests today. Please continue on an existing one.");
    }

    const { ticket } = await createTicketAndMessage(repo, {
      account,
      user,
      input,
      source: ["account", "player", "help_centre"].includes(String(body?.source))
        ? String(body.source)
        : "help_centre",
    });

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

    return Response.json({ ok: true, data: { ticket_id: ticket.id, ticket_number: ticket.ticket_number } });
  } catch (error) {
    return failureResponse(error);
  }
});