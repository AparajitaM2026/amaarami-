import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createLiveRepository } from "../../shared/live.ts";

/**
 * live_dailyMaintenance — the live side of the nightly job.
 *
 * 1. Contract notices to admins at 30 and 7 days before contract_end.
 * 2. After contract_end the channel is suspended and the change is audited.
 * 3. Programmes that ended more than 7 days ago are deleted.
 *
 * Contract: POST /api/cron/live-daily → { notices, suspended, programmes_deleted }
 * Permission: scheduled (no user) or an app admin.
 */

const CHANNEL_LINK = "/admin/content/live-channels";
const DAY_MS = 24 * 60 * 60 * 1000;
const NOTICE_STAGES = [
  { days: 30, templateKey: "live.contract_expiring_30" },
  { days: 7, templateKey: "live.contract_expiring_7" },
];

// ===== LOGIC (portable) =====
export async function runLiveDailyMaintenance(liveRepo, { nowMs = Date.now() } = {}) {
  const summary = { notices: 0, suspended: [], programmes_deleted: 0 };
  const channels = await liveRepo.listChannels();

  for (const channel of channels) {
    const end = channel.contract_end ? new Date(channel.contract_end).getTime() : NaN;
    if (!Number.isFinite(end)) continue;

    if (end <= nowMs) {
      if (channel.status !== "active" && channel.status !== "draft") continue;
      const reason = `Licence contract ended on ${new Date(end).toISOString().slice(0, 10)}.`;
      await liveRepo.updateChannel(channel.id, { status: "suspended", suspended_reason: reason });
      await liveRepo.writeAudit({
        action: "live.channel_contract_expired",
        entity_type: "LiveChannel",
        entity_id: channel.id,
        before: { status: channel.status, contract_end: channel.contract_end },
        after: { status: "suspended", suspended_reason: reason },
        occurred_at: new Date(nowMs).toISOString(),
      });
      summary.suspended.push(channel.id);
      continue;
    }

    const days = Math.ceil((end - nowMs) / DAY_MS);
    // Only the tightest stage that applies: 7 days supersedes the 30-day notice.
    const stage = NOTICE_STAGES.find((entry) => days <= entry.days);
    if (!stage) continue;

    const since = new Date(nowMs - 30 * DAY_MS).toISOString();
    const alreadySent = await liveRepo.listNotices(stage.templateKey, CHANNEL_LINK, since);
    if (alreadySent.some((row) => String(row.body ?? "").includes(channel.name))) continue;

    const admins = await liveRepo.listAdminUsers();
    await Promise.all(
      (admins ?? []).map((admin) =>
        liveRepo.createNotification({
          user_id: admin.id,
          notification_type: "system",
          template_key: stage.templateKey,
          title: `Live contract ends in ${days} day${days === 1 ? "" : "s"}: ${channel.name}`,
          body: `${channel.name} (${channel.slug}) is covered until ${new Date(end).toISOString().slice(0, 10)}. Renew the contract or the channel is suspended automatically.`,
          link: CHANNEL_LINK,
        }),
      ),
    );
    summary.notices += 1;
  }

  const cutoff = new Date(nowMs - 7 * DAY_MS).toISOString();
  summary.programmes_deleted = await liveRepo.deleteProgrammesEndedBefore(cutoff);
  return summary;
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (user && user.role !== "admin") {
      return Response.json(
        { ok: false, error: { code: "forbidden", message: "Admins only." } },
        { status: 403 },
      );
    }
    await readBody(req);
    const data = await runLiveDailyMaintenance(createLiveRepository(base44));
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});