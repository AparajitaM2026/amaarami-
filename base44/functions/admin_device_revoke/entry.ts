import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import {
  failureResponse,
  readBody,
  createAccountsRepository,
  auditEntry,
  notFound,
} from "../../shared/accounts.ts";

/**
 * admin_device_revoke — support revoking a subscriber's device.
 *
 * Contract: POST /api/v1/admin/devices/{id}/revoke → Device
 * Permission: profiles_devices.edit
 */

// ===== LOGIC (portable) =====
export async function adminRevokeDevice(repo, user, input, req) {
  const device = await repo.getDevice(String(input?.id ?? ""));
  if (!device) throw notFound("That device no longer exists.");
  const updated = await repo.updateDevice(device.id, {
    status: "revoked",
    revoked_at: new Date().toISOString(),
  });
  await repo.createAudit(
    auditEntry(user, req, {
      action: "admin.device.revoke",
      entity_type: "Device",
      entity_id: device.id,
      before: { status: device.status, device_name: device.device_name ?? "" },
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
    const user = await base44.auth.me().catch(() => null);
    try {
      await requirePermission(createAuthzRepository(base44), user, "profiles_devices", "edit");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }
    const body = await readBody(req);
    const repo = createRepository(base44);
    const data = await adminRevokeDevice(repo, user, body, req);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});