import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authenticate, failureResponse, readBody } from "../../shared/accounts.ts";
import { can, forbidden, isOwner, permissionsForUser } from "../../shared/authz.ts";
import { num } from "../../shared/playback.ts";
import {
  classifyHealth,
  createLiveRepository,
  probeManifest,
} from "../../shared/live.ts";

/**
 * live_healthCheck — fetch a channel's master manifest and one media playlist.
 *
 * ok = answered in under 3 s; degraded = slow, or the master loaded with no
 * playable variant; down = error or timeout. One LiveHealthCheck row per run.
 * After two consecutive failures the channel is marked down and Super Admins are
 * notified ONCE; recovery clears the alert.
 *
 * NOTE shown in admin: this check runs from our server and cannot detect
 * browser playback (CORS) problems.
 *
 * Contract: POST /api/v1/live/health → { channel_id, result, consecutive_failures }
 * Permission: live_channels.view/edit (staff) · scheduled (no user)
 */

// ===== LOGIC (portable) =====
export async function checkChannelLogic(liveRepo, channel, { nowMs = Date.now(), fetchImpl = fetch } = {}) {
  const targets = [
    { url: channel.stream_url, label: "primary" },
    { url: channel.backup_stream_url, label: "backup" },
  ].filter((target) => Boolean(target.url));

  let outcome = {
    result: "down",
    message: "No stream URL is configured.",
    http_status: 0,
    latency_ms: 0,
    url_checked: "primary",
  };

  for (const target of targets) {
    try {
      const probe = await probeManifest(target.url, { fetchImpl });
      const verdict = classifyHealth({
        httpStatus: probe.http_status,
        latencyMs: probe.latency_ms,
        isMaster: probe.is_master,
        mediaOk: probe.media_ok,
      });
      outcome = {
        ...verdict,
        http_status: probe.http_status,
        latency_ms: probe.latency_ms,
        url_checked: target.label,
      };
      if (verdict.result !== "down") break;
    } catch (error) {
      outcome = {
        result: "down",
        message: String(error?.message ?? "The request failed.").slice(0, 300),
        http_status: 0,
        latency_ms: 0,
        url_checked: target.label,
      };
    }
  }

  const checkedAt = new Date(nowMs).toISOString();
  await liveRepo.createCheck({
    channel_id: channel.id,
    checked_at: checkedAt,
    url_checked: outcome.url_checked,
    http_status: num(outcome.http_status, 0),
    latency_ms: num(outcome.latency_ms, 0),
    result: outcome.result,
    message: String(outcome.message ?? "").slice(0, 400),
  });

  const previous = num(channel.consecutive_failures, 0);
  const failures = outcome.result === "down" ? previous + 1 : 0;
  const patch = {
    health_status: outcome.result,
    last_checked_at: checkedAt,
    last_error: outcome.result === "down" ? String(outcome.message ?? "").slice(0, 400) : "",
    consecutive_failures: failures,
  };
  // Only a run that could actually read a manifest refreshes the activation
  // check: a degraded-but-reachable channel still proves the URL works.
  if (outcome.result !== "down") {
    patch.manifest_check_ok = true;
    patch.manifest_checked_at = checkedAt;
  }
  await liveRepo.updateChannel(channel.id, patch);

  // Notified once at the second failure, and once on the way back up.
  if (failures === 2) await notifyAdmins(liveRepo, channel, "down", outcome.message);
  if (previous >= 2 && failures === 0) await notifyAdmins(liveRepo, channel, "recovered", "");

  return {
    channel_id: channel.id,
    channel_name: channel.name,
    result: outcome.result,
    message: outcome.message,
    http_status: num(outcome.http_status, 0),
    latency_ms: num(outcome.latency_ms, 0),
    url_checked: outcome.url_checked,
    consecutive_failures: failures,
    checked_at: checkedAt,
  };
}

async function notifyAdmins(liveRepo, channel, kind, message) {
  const admins = await liveRepo.listAdminUsers();
  const down = kind === "down";
  await Promise.all(
    (admins ?? []).map((admin) =>
      liveRepo.createNotification({
        user_id: admin.id,
        notification_type: "system",
        template_key: down ? "live.channel_down" : "live.channel_recovered",
        title: down
          ? `Live channel down: ${channel.name}`
          : `Live channel recovered: ${channel.name}`,
        body: down
          ? `Two health checks in a row failed. ${String(message ?? "").slice(0, 300)}`
          : "The channel is answering again.",
        link: "/admin/content/live-channels",
      }),
    ),
  );
  await liveRepo.writeAudit({
    action: down ? "live.channel_down" : "live.channel_recovered",
    entity_type: "LiveChannel",
    entity_id: channel.id,
    after: { health_status: down ? "down" : "ok" },
    occurred_at: new Date().toISOString(),
  });
}

// ===== PERMISSION =====
async function assertCanCheck(user, liveRepo) {
  // No user: the scheduled workflow run.
  if (!user) return { scheduled: true };
  if (isOwner(user)) return { scheduled: false };
  const [assignments, rolePermissions] = await Promise.all([
    liveRepo.listAssignments(user.id),
    liveRepo.listRolePermissions(),
  ]);
  const map = permissionsForUser(user, assignments, rolePermissions);
  if (!can(map, "live_channels", "view") && !can(map, "live_channels", "edit")) {
    throw forbidden("You do not have access to live channels.");
  }
  return { scheduled: false };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    let user = null;
    try {
      user = await authenticate(base44);
    } catch {
      user = null; // scheduled run
    }
    const body = await readBody(req);
    const liveRepo = createLiveRepository(base44);
    await assertCanCheck(user, liveRepo);

    const channelId = String(body?.channel_id ?? "").trim();
    const targets = channelId
      ? [await liveRepo.getChannel(channelId)].filter(Boolean)
      : await liveRepo.listActiveChannels();

    const results = [];
    for (const channel of targets.slice(0, 50)) {
      results.push(await checkChannelLogic(liveRepo, channel));
    }
    return Response.json({
      ok: true,
      data: { checked_at: new Date().toISOString(), count: results.length, results },
    });
  } catch (error) {
    return failureResponse(error);
  }
});