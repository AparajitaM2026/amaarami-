import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  failureResponse,
  readBody,
  createAccountsRepository,
} from "../../shared/accounts.ts";
import { registerDeviceLogic } from "../../shared/devices.ts";
import { createEntitlementReader } from "../../shared/entitlements.ts";

/**
 * devices_registerCurrent — register or refresh the browser's own device.
 * A revoked device answers forbidden so the app signs the session out; a new
 * device beyond devices.max_per_account answers conflict with the device list.
 *
 * The logic lives in shared/devices.ts so playback_start registers a browser
 * exactly the same way instead of refusing it.
 *
 * Contract: POST /api/v1/me/devices/current → Device
 * Permission: signed_in
 */
export { registerDeviceLogic };

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const repo = createAccountsRepository(base44);
  repo.entitlementForAccount = createEntitlementReader(base44);
  return repo;
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await authenticate(base44);
    const body = await readBody(req);
    const repo = createRepository(base44);
    const data = await registerDeviceLogic(repo, user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});