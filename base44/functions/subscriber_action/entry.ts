import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody, validation } from "../../shared/accounts.ts";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import { auditRow, nowIso } from "../../shared/billing.ts";
import { createSubscriberRepository } from "../../shared/subscribers.ts";
import { notifyAccount } from "../../shared/notifications.ts";

/**
 * subscriber_action — the audited account actions staff take: suspend,
 * reactivate and sign out all devices. Suspension ends every active stream.
 *
 * Contract: POST /api/v1/admin/subscribers/{id}/actions
 * Permission: subscribers.edit
 */

export const ACTIONS = Object.freeze(["suspend", "reactivate", "sign_out_all"]);

// ===== LOGIC (portable) =====
export async function runSubscriberAction(repo, user, input) {
  const accountId = String(input?.account_id ?? "");
  const action = String(input?.action ?? "");
  const reason = String(input?.reason ?? "").trim();
  if (!ACTIONS.includes(action)) throw validation("Choose an action.");
  const account = accountId ? await repo.getAccount(accountId) : null;
  if (!account) throw notFound("That account no longer exists.");
  if (reason.length < 3) throw validation("Give a reason for this change.");

  const now = nowIso();
  const endStreams = async () => {
    const sessions = await repo.listSessionsByAccount(account.id);
    for (const session of sessions.filter((row) => row.status === "active")) {
      await repo.updateSession(session.id, { status: "ended", ended_at: now });
    }
    return sessions.filter((row) => row.status === "active").length;
  };

  if (action === "suspend") {
    await repo.updateAccount(account.id, { status: "suspended" });
    const ended = await endStreams();
    await repo.createAudit(
      auditRow(user, {
        action: "account.suspended",
        entity_type: "Account",
        entity_id: account.id,
        before: { status: account.status ?? "active" },
        after: { status: "suspended", reason: reason.slice(0, 400), streams_ended: ended },
      }),
    );
    return { account_id: account.id, status: "suspended", streams_ended: ended };
  }

  if (action === "reactivate") {
    await repo.updateAccount(account.id, { status: "active" });
    await repo.createAudit(
      auditRow(user, {
        action: "account.reactivated",
        entity_type: "Account",
        entity_id: account.id,
        before: { status: account.status ?? "suspended" },
        after: { status: "active", reason: reason.slice(0, 400) },
      }),
    );
    return { account_id: account.id, status: "active", streams_ended: 0 };
  }

  const devices = await repo.listDevicesByAccount(account.id);
  for (const device of devices.filter((row) => row.status !== "revoked")) {
    await repo.updateDevice(device.id, { status: "revoked", revoked_at: now });
  }
  const ended = await endStreams();
  await repo.createAudit(
    auditRow(user, {
      action: "account.signed_out_all",
      entity_type: "Account",
      entity_id: account.id,
      before: null,
      after: { devices: devices.length, streams_ended: ended, reason: reason.slice(0, 400) },
    }),
  );
  return { account_id: account.id, status: account.status ?? "active", devices: devices.length, streams_ended: ended };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createSubscriberRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    // Suspending or reactivating an account is an approval-level action: a role
    // that may edit a subscriber (Support Agent) does not get it.
    const sensitive = ["suspend", "reactivate"].includes(String(body?.action ?? ""));
    await requirePermission(
      createAuthzRepository(base44),
      user,
      "subscribers",
      sensitive ? "approve" : "edit",
    );
    const data = await runSubscriberAction(createRepository(base44), user, body);
    if (String(body?.action) === "suspend") {
      await notifyAccount(base44, data.account_id, "account.suspended", { action_url: "/help/contact" }, `suspend:${data.account_id}:${nowIso()}`);
    }
    if (String(body?.action) === "reactivate") {
      await notifyAccount(base44, data.account_id, "account.reactivated", { action_url: "/" }, `reactivate:${data.account_id}:${nowIso()}`);
    }
    return Response.json({ ok: true, data });
  } catch (error) {
    const failure = authzFailure(error);
    if (failure) return Response.json(failure.body, { status: failure.status });
    return failureResponse(error);
  }
});