import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";
import { createPlaybackRepository, toMs } from "../../shared/playback.ts";
import {
  engagementContext,
  historyItem,
  HISTORY_LIMIT,
  loadEpisodeLabels,
  loadPlayableEpisodes,
  loadTitleStates,
} from "../../shared/engagement.ts";

/**
 * history_list — this profile's viewing history: date, title, episode, progress.
 *
 * Contract: GET /api/v1/me/profiles/{profile_id}/history
 * Permission: signed_in (own profile)
 */

// ===== LOGIC (portable) =====
export async function listHistory(repo, user, input) {
  const ctx = await engagementContext(repo, user, input);
  const rows = (await repo.listProgressByProfile(ctx.profile.id))
    .filter((row) => !row.is_hidden_from_history)
    .sort((left, right) => (toMs(right.last_watched_at) || 0) - (toMs(left.last_watched_at) || 0))
    .slice(0, HISTORY_LIMIT);

  const titleIds = [...new Set(rows.map((row) => row.title_id))];
  const [states, episodes] = await Promise.all([
    loadTitleStates(repo, { ...ctx, titleIds }),
    loadPlayableEpisodes(repo, titleIds, ctx.now),
  ]);
  const labels = await loadEpisodeLabels(repo, episodes);
  return listResult(rows.map((row) => historyItem(row, { states, labels, episodes })));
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
    return Response.json({ ok: true, data: await listHistory(createRepository(base44), user, body) });
  } catch (error) {
    return failureResponse(error);
  }
});