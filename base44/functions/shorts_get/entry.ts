import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createShortsRepository } from "../../shared/shorts.ts";
import { buildShort, resolveViewer } from "../../shared/shortsQuery.ts";

/**
 * shorts_get — one clip, for a shared /shorts/:id link. Same visibility rules as
 * the feed: a clip the viewer may not see answers NOT_AVAILABLE.
 *
 * Contract: GET /api/v1/shorts/{id}
 * Permission: public
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const url = new URL(req.url);
    const body = await readBody(req);
    const input = { ...body, dev_country: body?.dev_country ?? url.searchParams.get("dev_country") ?? "" };
    const id = String(body?.id ?? url.searchParams.get("id") ?? "");
    const repo = createShortsRepository(base44);
    const viewer = await resolveViewer(repo, user, input);
    const data = await buildShort(repo, viewer, id, {
      secret: Deno.env.get("SIMULATOR_SIGNING_SECRET") ?? "",
    });
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});