import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody, validation } from "../../shared/accounts.ts";
import { createPlaybackRepository } from "../../shared/playback.ts";
import { resolveOwnedProfile } from "../../shared/engagement.ts";

/**
 * history_hide — hide one title or one episode from history. A hidden item also
 * leaves Continue Watching.
 *
 * Contract: POST /api/v1/me/history/hide
 * Permission: signed_in (own profile)
 */

// ===== LOGIC (portable) =====
export async function hideHistory(repo, user, input) {
  const { profile } = await resolveOwnedProfile(repo, user, input?.profile_id);
  const titleId = String(input?.title_id ?? "").trim();
  const episodeId = String(input?.episode_id ?? "").trim();
  if (!titleId && !episodeId) throw validation("Which title or episode?");

  const rows = await repo.listProgressByProfile(profile.id);
  const targets = rows.filter((row) => {
    if (titleId && row.title_id !== titleId) return false;
    if (episodeId && String(row.episode_id ?? "") !== episodeId) return false;
    return true;
  });

  for (const row of targets) {
    await repo.updateProgress(row.id, { is_hidden_from_history: true });
  }
  return { hidden: targets.length };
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
    return Response.json({ ok: true, data: await hideHistory(createRepository(base44), user, body) });
  } catch (error) {
    return failureResponse(error);
  }
});