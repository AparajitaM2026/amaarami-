import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody, validation } from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";
import { createPlaybackRepository, isSessionLive, mergePlaybackSettings, num, PLAYBACK_SETTING_KEYS } from "../../shared/playback.ts";

/**
 * admin_streams_list — the "Active streams" section of Profiles & Devices:
 * every live playback session on one account.
 *
 * Contract: GET /api/v1/admin/accounts/{account_id}/streams
 * Permission: profiles_devices.view
 */

// ===== LOGIC (portable) =====
export async function listAccountStreams(repo, guard, input) {
  await guard("profiles_devices", "view");
  const accountId = String(input?.account_id ?? "").trim();
  if (!accountId) throw validation("Which account?");

  const settings = mergePlaybackSettings(
    await repo.listPlaybackSettings(Object.values(PLAYBACK_SETTING_KEYS)),
  );
  const now = Date.now();
  const sessions = await repo.listSessionsByAccount(accountId);
  const live = sessions.filter((row) => isSessionLive(row, settings.session_timeout_sec, now));

  const [devices, profiles, titles] = await Promise.all([
    repo.listDevices(accountId),
    repo.listProfilesByIds(live.map((row) => row.profile_id)),
    repo.listTitlesByIds(live.map((row) => row.title_id)),
  ]);
  const deviceById = new Map((devices ?? []).map((row) => [row.id, row]));
  const profileById = new Map((profiles ?? []).map((row) => [row.id, row]));
  const titleById = new Map((titles ?? []).map((row) => [row.id, row]));

  return listResult(
    live.map((row) => ({
      session_id: row.id,
      profile_name: profileById.get(row.profile_id)?.name ?? "",
      device_name: deviceById.get(row.device_id)?.device_name || row.device_id,
      device_type: deviceById.get(row.device_id)?.device_type ?? "",
      title_name: titleById.get(row.title_id)?.original_title ?? "",
      country: row.country ?? "",
      started_at: row.started_at ?? "",
      last_heartbeat_at: row.last_heartbeat_at ?? "",
    })),
  );
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createPlaybackRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const data = await listAccountStreams(
      createRepository(base44),
      createPermissionGuard(base44, user),
      body,
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});