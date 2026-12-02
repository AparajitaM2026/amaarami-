/**
 * Device registration — portable.
 *
 * A device is identified per ACCOUNT: one Device row per (account_id,
 * device_key). The same browser may be registered under several accounts, so
 * every lookup is scoped to the account it is acting for — never by device_key
 * alone. Shared by devices_registerCurrent and playback_start, which registers
 * the browser on the spot when this account has never seen it.
 */
import {
  DEVICE_TYPES,
  conflict,
  forbidden,
  notFound,
  readNumberSetting,
  validation,
} from "./accounts.ts";
import { normalizeCountryCode } from "./markets.ts";

// ===== LOGIC (portable) =====
export async function registerDeviceLogic(repo, user, input) {
  const deviceKey = String(input?.device_key ?? "").trim().slice(0, 80);
  if (!deviceKey) throw validation("A device key is required.");

  // A caller may name the account it is acting for (playback passes the
  // profile's account so the device lands where the session lives). It is only
  // honoured when the caller owns it, so nobody can register into another
  // account.
  const requestedId = String(input?.account_id ?? "").trim();
  const requested = requestedId ? await repo.getAccount(requestedId) : null;
  const account =
    requested && requested.owner_user_id === user.id
      ? requested
      : user.account_id
        ? await repo.getAccount(user.account_id)
        : await repo.findAccountByOwner(user.id);
  if (!account) throw notFound("This account has not been set up yet.");

  const now = new Date().toISOString();
  const country =
    normalizeCountryCode(input?.dev_country) || normalizeCountryCode(account.country);
  const deviceType = DEVICE_TYPES.includes(input?.device_type) ? input.device_type : "other";
  const base = {
    user_id: user.id,
    device_name: String(input?.device_name ?? "This device").slice(0, 60),
    device_type: deviceType,
    platform: String(input?.platform ?? "").slice(0, 60),
    last_seen_at: now,
    last_country: country,
  };

  // The key is the identity *within this account*. Only when a browser lost its
  // key do we adopt the row already recording it (same type + platform), so it
  // is never listed twice.
  const existing =
    (await repo.findDevice(account.id, deviceKey)) ??
    (await repo.findDeviceByFingerprint(account.id, {
      device_type: deviceType,
      platform: base.platform,
    }));

  if (existing) {
    // Revoking a device ends the sessions that existed at that moment. A sign-in
    // that happened afterwards (a later session id, or none reported at all)
    // makes the device active again instead of blocking it forever — that is
    // what used to trap the browser in a sign-in loop. revoked_at is kept.
    const reactivating = existing.status === "revoked";
    if (reactivating) {
      const revokedAt = Date.parse(String(existing.revoked_at ?? ""));
      const startedAt = Date.parse(String(input?.session_started_at ?? ""));
      if (Number.isFinite(revokedAt) && Number.isFinite(startedAt) && startedAt <= revokedAt) {
        throw forbidden("This device was signed out. Sign in again to continue.", {
          device_key: deviceKey,
          revoked_at: existing.revoked_at,
        });
      }
    }
    const patch = { ...base, device_key: deviceKey };
    if (reactivating) {
      patch.status = "active";
      if (!patch.revoked_at && existing.revoked_at) patch.revoked_at = existing.revoked_at;
    }
    const updated = await repo.updateDevice(existing.id, patch);
    // Drop any older rows still holding this key in this account.
    const rows = await repo.listDevices(account.id);
    const duplicates = rows.filter((row) => row.id !== existing.id && row.device_key === deviceKey);
    await Promise.all(duplicates.map((row) => repo.deleteDevice(row.id)));
    return updated;
  }

  // The subscription's plan sets the device limit; the setting is the fallback
  // for an account with no entitled subscription (a staff preview).
  let max = await readNumberSetting(repo, "devices.max_per_account");
  if (typeof repo.entitlementForAccount === "function") {
    const entitlement = await repo.entitlementForAccount(account.id);
    if (entitlement.is_entitled) max = entitlement.max_devices;
  }
  const devices = await repo.listDevices(account.id);
  const active = devices.filter((row) => row.status === "active");
  if (active.length >= max) {
    throw conflict(`An account can have ${max} devices. Remove one to continue.`, {
      max_devices: max,
      devices: active.map((row) => ({
        id: row.id,
        device_name: row.device_name,
        device_type: row.device_type,
        last_seen_at: row.last_seen_at,
      })),
    });
  }

  return repo.createDevice({
    account_id: account.id,
    device_key: deviceKey,
    status: "active",
    ...base,
  });
}

export default registerDeviceLogic;