import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody, notFound, validation } from "../../shared/accounts.ts";
import { createPlaybackRepository } from "../../shared/playback.ts";
import { engagementContext, loadTitleStates } from "../../shared/engagement.ts";

/**
 * watchlist_toggle — add a title to My List, or take it out again.
 *
 * Contract: POST /api/v1/me/profiles/{profile_id}/watchlist → { in_list }
 * Permission: signed_in (own profile)
 */

// ===== LOGIC (portable) =====
export async function toggleWatchlist(repo, user, input) {
  const titleId = String(input?.title_id ?? "").trim();
  if (!titleId) throw validation("Which title?");
  const ctx = await engagementContext(repo, user, input);

  const existing = await repo.findWatchlistItem(ctx.profile.id, titleId);
  if (existing) {
    await repo.deleteWatchlistItem(existing.id);
    return { in_list: false, title_id: titleId };
  }

  const states = await loadTitleStates(repo, { ...ctx, titleIds: [titleId] });
  const state = states.get(titleId);
  if (!state || !state.visible) throw notFound("not_found");

  await repo.createWatchlistItem({ profile_id: ctx.profile.id, title_id: titleId });
  return { in_list: true, title_id: titleId };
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
    return Response.json({ ok: true, data: await toggleWatchlist(createRepository(base44), user, body) });
  } catch (error) {
    return failureResponse(error);
  }
});