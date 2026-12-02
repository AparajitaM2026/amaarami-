import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authenticate, failureResponse, createAccountsRepository, notFound } from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";

/**
 * devices_listMine — the devices registered to the caller's account.
 *
 * Contract: GET /api/v1/me/devices → ListResult<Device>
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function listMyDevices(repo, user) {
  const account = user.account_id ? await repo.getAccount(user.account_id) : await repo.findAccountByOwner(user.id);
  if (!account) throw notFound("This account has not been set up yet.");
  const rows = await repo.listDevices(account.id);
  const items = [...rows].sort(
    (left, right) => Date.parse(right.last_seen_at ?? 0) - Date.parse(left.last_seen_at ?? 0),
  );
  return listResult(items);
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
    const data = await listMyDevices(repo, user);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});