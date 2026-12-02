import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { applyTitleStatusChange, createCatalogueRepository } from "../../shared/catalogue.ts";

/**
 * title_changeStatus — the review and publish workflow for one title.
 *
 * draft → in_review (edit) · in_review → approved (approve) · in_review → draft
 * with a comment (approve, reject) · approved → published or scheduled (approve)
 * · published → unpublished and back (approve) · anything but published →
 * archived (delete). Publishing runs checkPublishReadiness first.
 *
 * Contract: POST /api/v1/admin/titles/{id}/status → Title
 * Permission: titles.<action> / series.<action>, action from the transition
 */

// ===== LOGIC (portable) =====
export async function changeTitleStatus(repo, guard, user, input, req) {
  return applyTitleStatusChange(repo, guard, user, input, req);
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createCatalogueRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await readBody(req);
    const data = await changeTitleStatus(
      createRepository(base44),
      createPermissionGuard(base44, user),
      user,
      body,
      req,
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});