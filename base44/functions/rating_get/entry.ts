import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";
import { createPlaybackRepository } from "../../shared/playback.ts";
import { resolveOwnedProfile } from "../../shared/engagement.ts";

/**
 * rating_get — this profile's thumbs votes (all of them, or one title).
 *
 * Contract: GET /api/v1/me/profiles/{profile_id}/ratings
 * Permission: signed_in (own profile)
 */

// ===== LOGIC (portable) =====
export async function getRatings(repo, user, input) {
  const { profile } = await resolveOwnedProfile(repo, user, input?.profile_id);
  const titleId = String(input?.title_id ?? "").trim();
  const rows = await repo.listRatingsByProfile(profile.id);
  const items = (titleId ? rows.filter((row) => row.title_id === titleId) : rows).map((row) => ({
    title_id: row.title_id,
    value: row.value,
  }));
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
    return Response.json({ ok: true, data: await getRatings(createRepository(base44), user, body) });
  } catch (error) {
    return failureResponse(error);
  }
});