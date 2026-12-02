import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, forbidden, readBody } from "../../shared/accounts.ts";
import { addDays, nowIso, toMs } from "../../shared/billing.ts";
import {
  createNotificationRepository,
  deliverBroadcast,
  notifyAccount,
  resolveAudience,
} from "../../shared/notifications.ts";
import { createSupportRepository, isOverdue } from "../../shared/support.ts";
import { createAuthzRepository } from "../../shared/authz.ts";
import {
  SHORTS_RIGHTS_TEMPLATE,
  dueRightsNotices,
  expiredOriginals,
  rightsMessage,
} from "../../shared/shortsRights.ts";

/**
 * jobs_runDaily — every nightly step, each idempotent:
 *   1. trial-ending messages (2 days before the trial ends)
 *   2. renewal reminders (7 days out, 6- and 12-month plans only)
 *   3. ticket auto-close (pending_customer, no reply for 7 days)
 *   4. SLA overdue scan (logged; the inbox already flags overdue rows)
 *   5. broadcasts that are due
 *
 * The "Daily jobs" workflow calls /api/cron/jobs-daily at 02:00 UTC; a Super
 * Admin can also press "Run daily jobs now".
 *
 * Contract: POST /api/v1/jobs/run-daily
 * Permission: app admin (manual) · scheduled (no user)
 */

const DAY_MS = 24 * 60 * 60 * 1000;

// ===== LOGIC (portable) =====
export function dueTrials(subscriptions, at = nowIso()) {
  const limit = toMs(at) + 2 * DAY_MS;
  return subscriptions.filter(
    (row) => row.status === "trialing" && row.trial_end && toMs(row.trial_end) > toMs(at) && toMs(row.trial_end) <= limit,
  );
}

export function dueRenewals(subscriptions, prices, at = nowIso()) {
  const limit = toMs(at) + 7 * DAY_MS;
  const longPlans = new Set(prices.filter((row) => ["semi_annual", "annual"].includes(row.period)).map((row) => row.id));
  return subscriptions.filter(
    (row) =>
      row.status === "active" &&
      longPlans.has(row.plan_price_id) &&
      row.current_period_end &&
      toMs(row.current_period_end) > toMs(at) &&
      toMs(row.current_period_end) <= limit,
  );
}

export function staleTickets(tickets, at = nowIso()) {
  const cutoff = toMs(at) - 7 * DAY_MS;
  return tickets.filter(
    (row) => row.status === "pending_customer" && toMs(row.last_customer_reply_at || row.created_date) < cutoff,
  );
}

export function dueBroadcasts(broadcasts, at = nowIso()) {
  return broadcasts.filter(
    (row) => row.status === "scheduled" && row.scheduled_at && toMs(row.scheduled_at) <= toMs(at),
  );
}

// ===== HANDLER (Base44) =====
/** App admins, plus staff roles that can see or publish Shorts. */
async function shortsStaff(base44) {
  const authz = createAuthzRepository(base44);
  const users = await base44.asServiceRole.entities.User.list("-created_date", 500).catch(() => []);
  const result = [];
  for (const candidate of users) {
    if (candidate.role === "admin") {
      result.push(candidate);
      continue;
    }
    if (candidate.user_type !== "staff" || (candidate.status ?? "active") !== "active") continue;
    const assignments = await authz.listAssignments(candidate.id);
    const permissions = await authz.listPermissionsByRoleIds(
      assignments.map((row) => row.staff_role_id).filter(Boolean),
    );
    if (permissions.some((row) => row.module === "shorts")) result.push(candidate);
  }
  return result;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (user && user.role !== "admin") throw forbidden("Admins only.");
    const input = await readBody(req);
    // scope "broadcasts" is the 15-minute dispatch pass; "all" is the nightly run.
    const scope = String(input?.scope ?? "all");

    const now = nowIso();
    const db = base44.asServiceRole.entities;
    const support = createSupportRepository(base44);
    const notifications = createNotificationRepository(base44);
    const counts = { trials: 0, renewals: 0, closed_tickets: 0, overdue_tickets: 0, broadcasts: 0 };

    const [subscriptions, prices] = await Promise.all([
      db.Subscription.list("-created_date", 500),
      db.PlanPrice.list("amount_minor", 500),
    ]);

    for (const subscription of scope === "broadcasts" ? [] : dueTrials(subscriptions, now)) {
      const result = await notifyAccount(
        base44,
        subscription.account_id,
        "subscription.trial_ending",
        { period_end: subscription.trial_end },
        subscription.id,
      );
      if (result.email || result.inapp) counts.trials += 1;
    }

    for (const subscription of scope === "broadcasts" ? [] : dueRenewals(subscriptions, prices, now)) {
      const result = await notifyAccount(
        base44,
        subscription.account_id,
        "subscription.renewal_reminder",
        { period_end: subscription.current_period_end },
        `${subscription.id}:${subscription.current_period_end}`,
      );
      if (result.email || result.inapp) counts.renewals += 1;
    }

    const tickets = await db.SupportTicket.list("-created_date", 500);
    for (const ticket of scope === "broadcasts" ? [] : staleTickets(tickets, now)) {
      await db.SupportTicket.update(ticket.id, { status: "closed", closed_at: now });
      counts.closed_tickets += 1;
    }

    counts.overdue_tickets =
      scope === "broadcasts" ? 0 : tickets.filter((row) => isOverdue(row, now)).length;

    const broadcasts = await db.MessageBroadcast.list("-created_date", 200);
    if (dueBroadcasts(broadcasts, now).length) {
      const [accounts, users, allSubscriptions, allPrices, plans, profiles, preferences] = await Promise.all([
        notifications.listAccounts(),
        notifications.listUsers(),
        notifications.listSubscriptions(),
        notifications.listPrices(),
        notifications.listPlans(),
        notifications.listProfiles(),
        notifications.listPreferences(),
      ]);
      const state = { accounts, users, subscriptions: allSubscriptions, prices: allPrices, plans, profiles, preferences };
      for (const broadcast of dueBroadcasts(broadcasts, now)) {
        const result = await deliverBroadcast(notifications, broadcast, state);
        await db.MessageBroadcast.update(broadcast.id, {
          status: result.failed && !result.sent ? "failed" : "sent",
          sent_at: now,
          recipients_count: result.recipients,
          sent_count: result.sent,
          failed_count: result.failed,
          excluded_no_consent: result.excludedNoConsent,
        });
        counts.broadcasts += 1;
      }
    }

    // Original Shorts: remind before the rights end, archive the day they do.
    let rightsMessages = 0;
    let archivedOriginals = 0;
    if (scope !== "broadcasts") {
      const [originals, recipients, previous] = await Promise.all([
        db.Short.filter({ short_type: "original" }, "-created_date", 500).catch(() => []),
        shortsStaff(base44),
        db.OutboundMessage.filter({ template_code: SHORTS_RIGHTS_TEMPLATE }, "-created_date", 2000).catch(() => []),
      ]);
      const alreadySent = new Set(previous.map((row) => row?.payload?.dedupe_key).filter(Boolean));
      for (const { short, days, days_left } of dueRightsNotices(originals, now)) {
        for (const person of recipients) {
          if (!person.email) continue;
          const key = `${short.id}:${days}:${person.id}`;
          if (alreadySent.has(key)) continue;
          alreadySent.add(key);
          await db.OutboundMessage.create(rightsMessage(short, person, days, days_left));
          rightsMessages += 1;
        }
      }
      for (const short of expiredOriginals(originals, now)) {
        await db.Short.update(short.id, { status: "archived", is_featured: false });
        await db.ContentStatusHistory.create({
          entity_type: "short",
          entity_id: short.id,
          from_status: short.status,
          to_status: "archived",
          changed_by: "system",
          comment: "Rights period ended.",
        });
        await db.AuditLog.create({
          actor_user_id: "system",
          actor_role: "system",
          action: "shorts.rights_expired_archive",
          entity_type: "Short",
          entity_id: short.id,
          before: { status: short.status },
          after: { status: "archived", rights_end: short.rights_end ?? "" },
          occurred_at: now,
        });
        archivedOriginals += 1;
      }
    }

    counts.shorts_rights_messages = rightsMessages;
    counts.shorts_archived = archivedOriginals;

    await support.createAudit({
      actor_user_id: user?.id ?? "system",
      actor_role: user?.role ?? "system",
      action: "jobs.run_daily",
      entity_type: "System",
      entity_id: addDays(now, 0).slice(0, 10),
      occurred_at: now,
      after: counts,
    });

    return Response.json({ ok: true, data: { ran_at: now, ...counts } });
  } catch (error) {
    return failureResponse(error);
  }
});