import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody, validation } from "../../shared/accounts.ts";
import { createPlaybackRepository } from "../../shared/playback.ts";
import { assertRemindable, engagementContext, loadTitleStates } from "../../shared/engagement.ts";

/**
 * reminder_toggle — "Remind me" on a title that is not out yet.
 *
 * Contract: POST /api/v1/me/profiles/{profile_id}/reminders → { is_set }
 * Permission: signed_in (own profile)
 */

// ===== LOGIC (portable) =====
export async function toggleReminder(repo, user, input) {
  const titleId = String(input?.title_id ?? "").trim();
  if (!titleId) throw validation("Which title?");
  const ctx = await engagementContext(repo, user, input);

  const existing = await repo.findReminder(ctx.profile.id, titleId);
  if (existing) {
    await repo.deleteReminder(existing.id);
    return { title_id: titleId, is_set: false };
  }

  const states = await loadTitleStates(repo, { ...ctx, titleIds: [titleId] });
  assertRemindable(states.get(titleId));

  await repo.createReminder({
    profile_id: ctx.profile.id,
    title_id: titleId,
    reminder_type: "release",
    channel: "in_app",
  });
  return { title_id: titleId, is_set: true };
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
    return Response.json({ ok: true, data: await toggleReminder(createRepository(base44), user, body) });
  } catch (error) {
    return failureResponse(error);
  }
});