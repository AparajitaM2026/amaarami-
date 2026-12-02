import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createPlaybackRepository } from "../../shared/playback.ts";
import {
  BECAUSE_ROWS_LIMIT,
  buildBecauseYouWatched,
  engagementContext,
} from "../../shared/engagement.ts";

/**
 * recommendations_becauseYouWatched — up to two "Because you watched" rows,
 * rule based on the primary genre and mood tags of what the profile watched.
 *
 * TODO: replace with the RecommendationProvider service later.
 *
 * Contract: GET /api/v1/me/profiles/{profile_id}/recommendations
 * Permission: signed_in (own profile)
 */

// ===== LOGIC (portable) =====
export async function becauseYouWatched(repo, user, input) {
  const ctx = await engagementContext(repo, user, input);
  const progressRows = await repo.listProgressByProfile(ctx.profile.id);
  const rows = await buildBecauseYouWatched(repo, { ...ctx, progressRows });
  return { items: rows.slice(0, BECAUSE_ROWS_LIMIT), total: rows.length, page: 1, page_size: rows.length };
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
    return Response.json({ ok: true, data: await becauseYouWatched(createRepository(base44), user, body) });
  } catch (error) {
    return failureResponse(error);
  }
});