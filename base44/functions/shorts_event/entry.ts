import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody, validation } from "../../shared/accounts.ts";
import {
  SHORT_DUPLICATE_WINDOW_SEC,
  SHORT_EVENTS,
  SHORT_EVENT_BATCH_MAX,
  SHORT_EVENT_RATE_MAX,
  SHORT_EVENT_RATE_WINDOW_MIN,
  createShortsRepository,
} from "../../shared/shorts.ts";
import { resolveViewer } from "../../shared/shortsQuery.ts";

/**
 * shorts_event — batched playback signals from the feed.
 *
 * At most 50 events per call, at most 300 per actor per 10 minutes, and an
 * event identical to one recorded in the last two seconds is ignored, so a
 * retry after a dropped connection never double-counts.
 *
 * Contract: POST /api/v1/shorts/events
 * Permission: public (visitors report through their anonymous id)
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const repo = createShortsRepository(base44);
    const viewer = await resolveViewer(repo, user, {
      profile_id: body?.profile_id,
      dev_country: body?.dev_country,
    });

    const anonymousId = String(body?.anonymous_id ?? "").trim().slice(0, 64);
    if (!viewer.profile?.id && !anonymousId) {
      throw validation("A profile or an anonymous id is required.");
    }

    const batch = Array.isArray(body?.batch) ? body.batch : [];
    if (!batch.length) return Response.json({ ok: true, data: { accepted: 0, ignored: 0 } });
    if (batch.length > SHORT_EVENT_BATCH_MAX) {
      throw validation(`Send at most ${SHORT_EVENT_BATCH_MAX} events per call.`);
    }

    const owner = { profile_id: viewer.profile?.id ?? "", anonymous_id: anonymousId };
    const since = new Date(Date.now() - SHORT_EVENT_RATE_WINDOW_MIN * 60000).toISOString();
    const recent = await repo.listEvents(
      {
        ...(owner.profile_id
          ? { profile_id: owner.profile_id }
          : { anonymous_id: owner.anonymous_id }),
        created_date: { $gte: since },
      },
      { limit: SHORT_EVENT_RATE_MAX + 50 },
    );
    if (recent.length >= SHORT_EVENT_RATE_MAX) {
      return Response.json(
        { ok: false, error: { code: "rate_limited", message: "Too many events — slow down." } },
        { status: 429 },
      );
    }

    const duplicateWindow = new Date(Date.now() - SHORT_DUPLICATE_WINDOW_SEC * 1000).toISOString();
    const duplicates = await repo.listEvents(
      {
        ...(owner.profile_id
          ? { profile_id: owner.profile_id }
          : { anonymous_id: owner.anonymous_id }),
        created_date: { $gte: duplicateWindow },
      },
      { limit: 200 },
    );
    const seen = new Set(duplicates.map((row) => `${row.short_id}|${row.event}`));

    const rows = [];
    let ignored = 0;
    for (const entry of batch.slice(0, SHORT_EVENT_BATCH_MAX)) {
      const shortId = String(entry?.short_id ?? "").trim();
      const event = String(entry?.event ?? "").trim();
      if (!shortId || !SHORT_EVENTS.includes(event)) {
        ignored += 1;
        continue;
      }
      const key = `${shortId}|${event}`;
      if (seen.has(key)) {
        ignored += 1;
        continue;
      }
      seen.add(key);
      rows.push({
        short_id: shortId,
        profile_id: owner.profile_id,
        anonymous_id: owner.anonymous_id,
        event,
        watched_ms: Math.max(0, Math.round(Number(entry?.watched_ms) || 0)),
      });
    }

    if (rows.length) await repo.createEvents(rows);
    return Response.json({ ok: true, data: { accepted: rows.length, ignored } });
  } catch (error) {
    return failureResponse(error);
  }
});