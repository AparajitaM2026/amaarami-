import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, notFound, readBody, unauthenticated, validation } from "../../shared/accounts.ts";
import { createShortsRepository } from "../../shared/shorts.ts";
import { resolveViewer } from "../../shared/shortsQuery.ts";

/**
 * shorts_like — a signed-in profile likes or unlikes one clip.
 *
 * The pair (short_id, profile_id) is unique: liking twice does nothing, and the
 * Short's counter follows the real number of likes.
 *
 * Contract: POST /api/v1/shorts/{id}/like
 * Permission: signed_in
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user?.id) throw unauthenticated();
    const body = await readBody(req);
    const repo = createShortsRepository(base44);
    const viewer = await resolveViewer(repo, user, { profile_id: body?.profile_id });
    if (!viewer.profile) throw validation("Choose a profile first.");

    const shortId = String(body?.short_id ?? "").trim();
    if (!shortId) throw validation("Which clip?");
    const short = await repo.getShort(shortId);
    if (!short || short.status !== "published") throw notFound("NOT_AVAILABLE");

    const liked = body?.liked !== false;
    const existing = await repo.findLike(shortId, viewer.profile.id);

    if (liked && !existing) {
      await repo.createLike({ short_id: shortId, profile_id: viewer.profile.id });
      await repo.createEvents([
        { short_id: shortId, profile_id: viewer.profile.id, event: "like", watched_ms: 0 },
      ]);
    }
    if (!liked && existing) {
      await repo.deleteLike(existing.id);
      await repo.createEvents([
        { short_id: shortId, profile_id: viewer.profile.id, event: "unlike", watched_ms: 0 },
      ]);
    }

    const counts = await repo.countLikesByShortIds([shortId]);
    const likeCount = counts.get(shortId) ?? 0;
    await repo.updateShort(shortId, { likes: likeCount }).catch(() => null);

    return Response.json({ ok: true, data: { short_id: shortId, liked, like_count: likeCount } });
  } catch (error) {
    return failureResponse(error);
  }
});