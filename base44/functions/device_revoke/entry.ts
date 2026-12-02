import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  failureResponse,
  readBody,
  createAccountsRepository,
  auditEntry,
  forbidden,
  notFound,
} from "../../shared/accounts.ts";

/**
 * device_revoke — sign one of the account's devices out.
 *
 * Contract: POST /api/v1/me/devices/{id}/revoke → Device
 * Permission: signed_in
 *
 * Real session revocation is implemented on our own backend in Milestone 2; for
 * now the device is marked revoked and the app signs out on its next page load.
 */

// ===== LOGIC (portable) =====
export async function revokeDeviceLogic(repo, user, input, req) {
  const device = await repo.getDevice(String(input?.id ?? ""));
  if (!device) throw notFound("That device no longer exists.");
  const account = await repo.getAccount(device.account_id);
  if (!account || account.owner_user_id !== user.id) throw forbidden("That device is not on your account.");

  const updated = await repo.updateDevice(device.id, {
    status: "revoked",
    revoked_at: new Date().toISOString(),
  });
  await repo.createAudit(
    auditEntry(user, req, {
      action: "device.revoke",
      entity_type: "Device",
      entity_id: device.id,
      before: { status: device.status },
      after: { status: "revoked" },
    }),
  );
  return updated;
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
    const data = await revokeDeviceLogic(repo, user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});