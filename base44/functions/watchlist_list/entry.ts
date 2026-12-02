import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";
import { createPlaybackRepository, num } from "../../shared/playback.ts";
import { engagementContext, loadTitleStates } from "../../shared/engagement.ts";

/**
 * watchlist_list — My List for one profile, newest first.
 *
 * Contract: GET /api/v1/me/profiles/{profile_id}/watchlist
 * Permission: signed_in (own profile)
 */

// ===== LOGIC (portable) =====
export async function listWatchlist(repo, user, input) {
  const ctx = await engagementContext(repo, user, input);
  const rows = await repo.listWatchlist(ctx.profile.id);
  const states = await loadTitleStates(repo, {
    ...ctx,
    titleIds: rows.map((row) => row.title_id),
  });

  const items = rows
    .map((row) => {
      const state = states.get(row.title_id);
      if (!state || !state.visible) return null;
      return {
        title_id: row.title_id,
        added_at: row.created_date ?? "",
        slug: state.title.slug,
        name: state.title.original_title,
        type: state.title.type,
        year: num(state.title.release_year) || null,
        maturity_code: state.title.maturity_code ?? "",
        poster_url: state.poster_url,
        landscape_url: state.landscape_url,
        is_locked: state.locked,
        is_upcoming: state.upcoming,
        release_date: state.upcoming ? state.title.publish_at ?? "" : "",
      };
    })
    .filter(Boolean);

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
    return Response.json({ ok: true, data: await listWatchlist(createRepository(base44), user, body) });
  } catch (error) {
    return failureResponse(error);
  }
});