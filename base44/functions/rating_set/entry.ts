import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody, notFound, validation } from "../../shared/accounts.ts";
import { createPlaybackRepository } from "../../shared/playback.ts";
import { engagementContext, loadTitleStates } from "../../shared/engagement.ts";

/**
 * rating_set — thumbs up or down on a title; null clears the vote.
 *
 * Contract: PUT /api/v1/me/profiles/{profile_id}/ratings/{title_id}
 * Permission: signed_in (own profile)
 */

// ===== LOGIC (portable) =====
export async function setRating(repo, user, input) {
  const titleId = String(input?.title_id ?? "").trim();
  if (!titleId) throw validation("Which title?");
  const value = input?.value ?? null;
  if (value !== null && value !== "up" && value !== "down") {
    throw validation("A rating is up, down or empty.");
  }
  const ctx = await engagementContext(repo, user, input);
  const existing = await repo.findRating(ctx.profile.id, titleId);

  if (value === null) {
    if (existing) await repo.deleteRating(existing.id);
    return { title_id: titleId, value: null };
  }

  const states = await loadTitleStates(repo, { ...ctx, titleIds: [titleId] });
  if (!states.get(titleId)?.visible) throw notFound("not_found");

  if (existing) await repo.updateRating(existing.id, { value });
  else await repo.createRating({ profile_id: ctx.profile.id, title_id: titleId, value });
  return { title_id: titleId, value };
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
    return Response.json({ ok: true, data: await setRating(createRepository(base44), user, body) });
  } catch (error) {
    return failureResponse(error);
  }
});