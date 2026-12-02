import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  failureResponse,
  readBody,
  createAccountsRepository,
  readNumberSetting,
  validation,
  DATA_REQUEST_TYPES,
} from "../../shared/accounts.ts";

/**
 * dataRequest_create — a subscriber's access, correction or deletion request.
 * due_at is now + data_requests.due_days.
 *
 * Contract: POST /api/v1/me/data-requests → DataRequest
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function createDataRequestLogic(repo, user, input) {
  const requestType = String(input?.request_type ?? "");
  if (!DATA_REQUEST_TYPES.includes(requestType)) {
    throw validation("Choose access, correction or deletion.");
  }
  const details = String(input?.details ?? "").trim();
  if (details.length > 1000) throw validation("Details are limited to 1000 characters.");

  const dueDays = await readNumberSetting(repo, "data_requests.due_days");
  const dueAt = new Date(Date.now() + dueDays * 24 * 60 * 60 * 1000).toISOString();

  return repo.createDataRequest({
    user_id: user.id,
    request_type: requestType,
    details,
    status: "open",
    due_at: dueAt,
  });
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
    const body = await readBody(req);
    const repo = createRepository(base44);
    const data = await createDataRequestLogic(repo, user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});