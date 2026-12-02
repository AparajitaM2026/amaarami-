import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse } from "../../shared/accounts.ts";
import { createPlaybackRepository } from "../../shared/playback.ts";
import { dispatchReminders } from "../../shared/engagement.ts";

/**
 * reminders_dispatch — callable job (every 15 minutes): a reminded title is now
 * playable, and a new episode of a followed series is now visible.
 *
 * Contract: POST /api/v1/internal/jobs/reminders-dispatch
 * Permission: internal (automation)
 */

// ===== LOGIC (portable) =====
export async function runReminderDispatch(repo, now = new Date().toISOString()) {
  return dispatchReminders(repo, now);
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createPlaybackRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async () => {
  try {
    const base44 = createClientFromRequest(new Request("http://local/job"));
    return Response.json({ ok: true, data: await runReminderDispatch(createRepository(base44)) });
  } catch (error) {
    return failureResponse(error);
  }
});