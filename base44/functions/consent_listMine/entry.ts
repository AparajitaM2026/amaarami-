import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  failureResponse,
  createAccountsRepository,
  latestConsents,
} from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";

/**
 * consent_listMine — the latest record per consent type for the caller.
 *
 * Contract: GET /api/v1/me/consents → ListResult<ConsentRecord>
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export function consentSummary(rows) {
  const latest = latestConsents(rows);
  const items = Object.values(latest).sort((left, right) =>
    String(left.consent_type).localeCompare(String(right.consent_type)),
  );
  return { ...listResult(items), history: rows };
}

export async function listMyConsents(repo, user) {
  const rows = await repo.listConsents(user.id);
  return consentSummary(rows);
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createAccountsRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await authenticate(base44);
    const repo = createRepository(base44);
    const data = await listMyConsents(repo, user);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});