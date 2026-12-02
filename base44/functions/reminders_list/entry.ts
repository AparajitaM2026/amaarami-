import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";
import { createPlaybackRepository } from "../../shared/playback.ts";
import { resolveOwnedProfile } from "../../shared/engagement.ts";

/**
 * reminders_list — the reminders this profile has set.
 *
 * Contract: GET /api/v1/me/profiles/{profile_id}/reminders
 * Permission: signed_in (own profile)
 */

// ===== LOGIC (portable) =====
export async function listReminders(repo, user, input) {
  const { profile } = await resolveOwnedProfile(repo, user, input?.profile_id);
  const rows = await repo.listReminders(profile.id);
  const titles = await repo.listTitlesByIds(rows.map((row) => row.title_id));
  const titleById = new Map((titles ?? []).map((row) => [row.id, row]));

  const items = rows.map((row) => {
    const title = titleById.get(row.title_id);
    return {
      id: row.id,
      title_id: row.title_id,
      slug: title?.slug ?? "",
      name: title?.original_title ?? "",
      reminder_type: row.reminder_type,
      channel: row.channel ?? "in_app",
      notified_at: row.notified_at ?? "",
      release_date: title?.publish_at ?? "",
    };
  });
  return listResult(items);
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
    return Response.json({ ok: true, data: await listReminders(createRepository(base44), user, body) });
  } catch (error) {
    return failureResponse(error);
  }
});