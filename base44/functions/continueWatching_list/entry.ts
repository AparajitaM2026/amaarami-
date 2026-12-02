import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";
import { createPlaybackRepository } from "../../shared/playback.ts";
import {
  assembleContinueWatching,
  engagementContext,
  loadEpisodeLabels,
  loadPlayableEpisodes,
  loadTitleStates,
} from "../../shared/engagement.ts";

/**
 * continueWatching_list — the latest progress per title, not completed, not
 * hidden, newest first. A finished episode of a series offers the next one.
 *
 * Contract: GET /api/v1/me/profiles/{profile_id}/continue-watching
 * Permission: signed_in (own profile)
 */

// ===== LOGIC (portable) =====
export async function listContinueWatching(repo, user, input) {
  const ctx = await engagementContext(repo, user, input);
  const rows = await repo.listProgressByProfile(ctx.profile.id);
  const titleIds = [...new Set(rows.map((row) => row.title_id))];
  const [states, episodes] = await Promise.all([
    loadTitleStates(repo, { ...ctx, titleIds }),
    loadPlayableEpisodes(repo, titleIds, ctx.now),
  ]);
  const labels = await loadEpisodeLabels(repo, episodes);
  return listResult(assembleContinueWatching(rows, { states, episodes, labels }));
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
    return Response.json({ ok: true, data: await listContinueWatching(createRepository(base44), user, body) });
  } catch (error) {
    return failureResponse(error);
  }
});