import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { createPermissionGuard } from "../../shared/authz.ts";
import { failureResponse, readBody } from "../../shared/accounts.ts";
import { createMediaRepository } from "../../shared/mediaRepository.ts";
import { checkAvailability } from "../../shared/rights.ts";

/**
 * availability_check — the "Check availability" tester. Runs the same
 * isTitleAvailable rule the subscriber pages use.
 *
 * Contract: POST /api/v1/admin/titles/{id}/availability → { available, reasons[] }
 * Permission: titles.view / series.view
 */

// ===== LOGIC (portable) =====
export async function runAvailabilityCheck(repo, guard, input) {
  return checkAvailability(repo, guard, input);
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
    const data = await runAvailabilityCheck(
      createRepository(base44),
      createPermissionGuard(base44, user),
      body,
    );
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});