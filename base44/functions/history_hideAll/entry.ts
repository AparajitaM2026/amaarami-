import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createPlaybackRepository } from "../../shared/playback.ts";
import { resolveOwnedProfile } from "../../shared/engagement.ts";

/**
 * history_hideAll — clear the whole viewing history of one profile.
 *
 * Contract: POST /api/v1/me/history/hide-all
 * Permission: signed_in (own profile)
 */

// ===== LOGIC (portable) =====
export async function hideAllHistory(repo, user, input) {
  const { profile } = await resolveOwnedProfile(repo, user, input?.profile_id);
  const rows = await repo.listProgressByProfile(profile.id);
  for (const row of rows) {
    await repo.updateProgress(row.id, { is_hidden_from_history: true });
  }
  return { hidden: rows.length };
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
    return Response.json({ ok: true, data: await hideAllHistory(createRepository(base44), user, body) });
  } catch (error) {
    return failureResponse(error);
  }
});