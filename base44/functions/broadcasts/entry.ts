import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody, validation } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, hasPermission, requirePermission } from "../../shared/authz.ts";
import { listUsersByIds } from "../../shared/staff.ts";
import { maskEmail } from "../../shared/support.ts";
import { auditRow, nowIso } from "../../shared/billing.ts";
import {
  createNotificationRepository,
  deliverBroadcast,
  renderTemplate,
  resolveAudience,
} from "../../shared/notifications.ts";

/**
 * broadcasts — admin announcements: list, audience preview, save, send a test,
 * send (Super Admin only) and cancel a scheduled one.
 *
 * Sending is gated on broadcasts.approve — a role that may compose broadcasts
 * still cannot send one.
 *
 * Contract: /api/v1/admin/broadcasts
 */

// ===== LOGIC (portable) =====
export function normalizeBroadcastInput(input) {
  const name = String(input?.name ?? "").trim();
  if (!name) throw validation("Give the broadcast a name.");
  const channelInapp = input?.channel_inapp !== false;
  const channelEmail = input?.channel_email === true;
  if (!channelInapp && !channelEmail) throw validation("Choose at least one channel.");
  const subject = String(input?.subject ?? "").trim();
  const body = String(input?.body ?? "").trim();
  if (!subject) throw validation("Add a subject.");
  if (!body) throw validation("Write the message.");
  const scheduledAt = input?.scheduled_at ? String(input.scheduled_at) : "";
  if (scheduledAt && Number.isNaN(Date.parse(scheduledAt))) throw validation("Choose a valid send time.");
  return {
    name: name.slice(0, 120),
    channel_inapp: channelInapp,
    channel_email: channelEmail,
    template_id: String(input?.template_id ?? ""),
    subject: subject.slice(0, 200),
    body,
    audience: {
      markets: (input?.audience?.markets ?? []).map((item) => String(item)),
      countries: (input?.audience?.countries ?? []).map((item) => String(item)),
      plan_ids: (input?.audience?.plan_ids ?? []).map((item) => String(item)),
      subscription_statuses: (input?.audience?.subscription_statuses ?? []).map((item) => String(item)),
      languages: (input?.audience?.languages ?? []).map((item) => String(item)),
    },
    is_promotional: input?.is_promotional === true,
    scheduled_at: scheduledAt,
  };
}

async function audienceState(repo) {
  const [accounts, users, subscriptions, prices, plans, profiles, preferences] = await Promise.all([
    repo.listAccounts(),
    repo.listUsers(),
    repo.listSubscriptions(),
    repo.listPrices(),
    repo.listPlans(),
    repo.listProfiles(),
    repo.listPreferences(),
  ]);
  return { accounts, users, subscriptions, prices, plans, profiles, preferences };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const action = String(body?.action ?? "list");
    const authz = createAuthzRepository(base44);
    const repo = createNotificationRepository(base44);
    const db = base44.asServiceRole.entities;

    if (action === "list") {
      await requirePermission(authz, user, "broadcasts", "view");
      const rows = await db.MessageBroadcast.list("-created_date", 200);
      return Response.json({ ok: true, data: { items: rows, total: rows.length, page: 1, page_size: rows.length } });
    }

    if (action === "preview") {
      await requirePermission(authz, user, "broadcasts", "view");
      const input = normalizeBroadcastInput(body);
      const { recipients, excludedNoConsent } = resolveAudience(await audienceState(repo), input.audience, {
        promotional: input.is_promotional,
      });
      return Response.json({
        ok: true,
        data: { recipients: recipients.length, excluded_no_consent: excludedNoConsent },
      });
    }

    if (action === "save") {
      const existing = body?.id ? await db.MessageBroadcast.get(String(body.id)).catch(() => null) : null;
      await requirePermission(authz, user, "broadcasts", "create");
      const data = normalizeBroadcastInput(body);
      const { recipients, excludedNoConsent } = resolveAudience(await audienceState(repo), data.audience, {
        promotional: data.is_promotional,
      });
      const patch = {
        ...data,
        recipients_count: recipients.length,
        excluded_no_consent: excludedNoConsent,
        status: data.scheduled_at ? "scheduled" : "draft",
      };
      const saved = existing
        ? await db.MessageBroadcast.update(existing.id, patch)
        : await db.MessageBroadcast.create({ ...patch, created_by: user?.id ?? "" });
      await repo.createAudit(
        auditRow(user, {
          action: existing ? "broadcast.updated" : "broadcast.created",
          entity_type: "MessageBroadcast",
          entity_id: saved.id,
          before: existing ? { status: existing.status } : null,
          after: { name: saved.name, status: saved.status, recipients: recipients.length },
        }),
      );
      return Response.json({ ok: true, data: saved });
    }

    if (action === "sendTest") {
      await requirePermission(authz, user, "broadcasts", "create");
      const input = normalizeBroadcastInput(body);
      if (!user?.email) throw validation("Your sign-in has no email address.");
      const now = nowIso();
      const reference = `broadcast-test:${user.id}:${now}`;
      const data = { customer_name: user.full_name || user.email, brand_name: (await repo.getSetting("brand.name")) ?? "" };
      if (input.channel_inapp) {
        await repo.createNotification({
          user_id: user.id,
          notification_type: "system",
          template_key: "broadcast.test",
          title: renderTemplate(input.subject, data).slice(0, 160),
          body: renderTemplate(input.body, data).slice(0, 500),
          link: "",
          campaign_id: reference,
        });
      }
      if (input.channel_email) {
        await repo.createOutbound({
          channel: "email",
          recipient: user.email,
          template_code: "broadcast_test",
          payload: { subject: renderTemplate(input.subject, data), body: renderTemplate(input.body, data), reference_id: reference },
          status: "simulated",
          provider: "simulated_mailbox",
          is_simulated: true,
          reference_id: reference,
        });
      }
      return Response.json({ ok: true, data: { sent_to: user.email, inapp: input.channel_inapp, email: input.channel_email } });
    }

    if (action === "send") {
      await requirePermission(authz, user, "broadcasts", "approve");
      const broadcast = await db.MessageBroadcast.get(String(body?.id ?? "")).catch(() => null);
      if (!broadcast) throw notFound("That broadcast no longer exists.");
      if (["sent", "sending", "cancelled"].includes(broadcast.status)) {
        throw validation("This broadcast has already been sent or cancelled.");
      }
      const state = await audienceState(repo);
      const { recipients, excludedNoConsent } = resolveAudience(state, broadcast.audience ?? {}, {
        promotional: broadcast.is_promotional === true,
      });
      const result = await deliverBroadcast(repo, broadcast, state);
      const saved = await db.MessageBroadcast.update(broadcast.id, {
        status: result.failed && !result.sent ? "failed" : "sent",
        sent_at: nowIso(),
        approved_by: user?.id ?? "",
        recipients_count: result.recipients,
        sent_count: result.sent,
        failed_count: result.failed,
        excluded_no_consent: result.excludedNoConsent,
      });
      await repo.createAudit(
        auditRow(user, {
          action: "broadcast.sent",
          entity_type: "MessageBroadcast",
          entity_id: broadcast.id,
          before: { status: broadcast.status },
          after: { recipients: result.recipients, sent: result.sent, failed: result.failed, excluded_no_consent: result.excludedNoConsent },
        }),
      );
      return Response.json({ ok: true, data: saved });
    }

    if (action === "cancel") {
      await requirePermission(authz, user, "broadcasts", "approve");
      const broadcast = await db.MessageBroadcast.get(String(body?.id ?? "")).catch(() => null);
      if (!broadcast) throw notFound("That broadcast no longer exists.");
      if (broadcast.status !== "scheduled") throw validation("Only a scheduled broadcast can be cancelled.");
      const saved = await db.MessageBroadcast.update(broadcast.id, { status: "cancelled" });
      await repo.createAudit(
        auditRow(user, {
          action: "broadcast.cancelled",
          entity_type: "MessageBroadcast",
          entity_id: broadcast.id,
          before: { status: "scheduled" },
          after: { status: "cancelled" },
        }),
      );
      return Response.json({ ok: true, data: saved });
    }

    if (action === "log") {
      await requirePermission(authz, user, "broadcasts", "view");
      // The recipient is an address: masked unless this staff member may reveal it.
      const canReveal = await hasPermission(authz, user, "subscribers", "approve");
      const [outbound, inapp] = await Promise.all([
        db.OutboundMessage.list("-created_date", 200),
        db.Notification.list("-created_date", 200),
      ]);
      // An in-app row stores the user, not an address: resolve it so the log
      // shows who got it (masked unless this staff member may reveal it).
      const inAppUsers = await listUsersByIds(base44, inapp.map((row) => row.user_id));
      const emailById = new Map(inAppUsers.map((row) => [row.id, row.email]));
      const items = [
        ...outbound.map((row) => ({
          id: row.id,
          recipient: canReveal ? row.recipient : maskEmail(row.recipient),
          channel: row.channel ?? "email",
          template_code: row.template_code ?? "",
          status: row.status ?? "",
          is_simulated: row.is_simulated !== false,
          broadcast_id: row.broadcast_id ?? "",
          account_id: row.account_id ?? "",
          reference_id: row.reference_id ?? "",
          subject: row.payload?.subject ?? "",
          created_at: row.created_date,
        })),
        ...inapp.map((row) => {
          const email = emailById.get(row.user_id) || "";
          // The template key: stored on the row, else the prefix of its
          // idempotency reference (`support.ticket_received:<ticket id>`).
          const reference = String(row.campaign_id ?? "");
          const fromReference = reference.includes(":") ? reference.split(":")[0] : "";
          return {
            id: row.id,
            recipient: email ? (canReveal ? email : maskEmail(email)) : row.user_id ?? "",
            channel: "in_app",
            template_code: row.template_key || fromReference || row.notification_type || "",
            status: row.read_at ? "read" : "delivered",
            is_simulated: false,
            broadcast_id: row.campaign_id ?? "",
            account_id: "",
            reference_id: row.id,
            subject: row.title ?? "",
            created_at: row.created_date,
          };
        }),
      ]
        .sort((left, right) => String(right.created_at).localeCompare(String(left.created_at)))
        .slice(0, 200);
      return Response.json({ ok: true, data: { items, total: items.length, page: 1, page_size: items.length } });
    }

    throw validation("Unknown action.");
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});