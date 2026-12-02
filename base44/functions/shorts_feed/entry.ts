import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createShortsRepository } from "../../shared/shorts.ts";
import { buildFeed, resolveViewer } from "../../shared/shortsQuery.ts";

/**
 * shorts_feed — the vertical feed.
 *
 * Visible clips only: published and in the past, a linked title that is live
 * (or coming soon) in the viewer's country with clip rights, and a maturity
 * rating inside the profile's ceiling. Visitors read the default visitor limit.
 *
 * Contract: GET/POST /api/v1/shorts/feed
 * Permission: public
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const url = new URL(req.url);
    const body = await readBody(req);
    const input = {
      ...body,
      dev_country: body?.dev_country ?? url.searchParams.get("dev_country") ?? "",
    };
    const repo = createShortsRepository(base44);
    const viewer = await resolveViewer(repo, user, input);
    const data = await buildFeed(repo, viewer, input, {
      secret: Deno.env.get("SIMULATOR_SIGNING_SECRET") ?? "",
    });
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});