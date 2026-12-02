import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import { simulateVideoEvent } from "../../shared/video.ts";

/**
 * video_simulateReady — the DevBadge "Simulate ready" button. Signs a
 * video.asset.ready event and runs it through the P03 pipeline.
 *
 * Contract: POST /api/v1/admin/video-assets/{id}/simulate-ready → IntegrationEvent
 * Permission: video_assets.edit
 */

// ===== LOGIC (portable) =====
export async function simulateReady(repo, guard, user, input, secret, nowIso, req) {
  return simulateVideoEvent(
    repo,
    repo.integrationEventRepository(),
    guard,
    user,
    input,
    "ready",
    secret,
    nowIso,
    req,
  );
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createMediaRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const data = await simulateReady(
      createRepository(base44),
      createPermissionGuard(base44, user),
      user,
      body,
      Deno.env.get("SIMULATOR_SIGNING_SECRET") ?? "",
      new Date().toISOString(),
      req,
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});