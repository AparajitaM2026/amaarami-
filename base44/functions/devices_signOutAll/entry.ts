import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  failureResponse,
  readBody,
  createAccountsRepository,
  auditEntry,
  notFound,
} from "../../shared/accounts.ts";

/**
 * devices_signOutAll — revoke every device except the one making the call.
 *
 * Contract: POST /api/v1/me/devices/sign-out-all → { revoked: number }
 * Permission: signed_in
 *
 * Real session revocation is implemented on our own backend in Milestone 2; for
 * now each other device is marked revoked.
 */

// ===== LOGIC (portable) =====
export async function signOutAllLogic(repo, user, input, req) {
  const deviceKey = String(input?.device_key ?? "").trim();
  const account = user.account_id ? await repo.getAccount(user.account_id) : await repo.findAccountByOwner(user.id);
  if (!account) throw notFound("This account has not been set up yet.");

  const now = new Date().toISOString();
  const devices = await repo.listDevices(account.id);
  const targets = devices.filter((row) => row.status === "active" && row.device_key !== deviceKey);
  for (const device of targets) {
    await repo.updateDevice(device.id, { status: "revoked", revoked_at: now });
  }

  await repo.createAudit(
    auditEntry(user, req, {
      action: "device.sign_out_all",
      entity_type: "Device",
      entity_id: account.id,
      before: { active: devices.filter((row) => row.status === "active").length },
      after: { revoked: targets.length, kept_device_key: deviceKey },
    }),
  );
  return { revoked: targets.length };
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
    const data = await signOutAllLogic(repo, user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});