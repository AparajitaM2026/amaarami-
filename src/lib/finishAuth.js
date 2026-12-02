import { accountService } from "@/services/accountService";
import { deviceService } from "@/services/deviceService";
import { getDeviceKey, describeDevice } from "@/lib/deviceKey";
import { getDeviceSession, resetDeviceSession } from "@/lib/deviceSession";
import { clearPendingSignup, readPendingSignup } from "@/lib/pendingSignup";

export const AFTER_AUTH = "/profiles";

/**
 * Everything that must happen the moment a session exists: account_bootstrap
 * (with the consents chosen at sign-up), then devices_registerCurrent, then the
 * way into the app. A failure here is not fatal — the account provider repeats
 * both calls on the next page load.
 */
export async function finishAuth(returnTo) {
  const destination = returnTo && returnTo !== "/" ? returnTo : AFTER_AUTH;
  // A sign-in starts a new browser session: a device revoked before this moment
  // ends its old sessions, not this one.
  resetDeviceSession();
  try {
    await accountService.bootstrap({ consents: readPendingSignup()?.consents });
    clearPendingSignup();
    await deviceService.registerCurrent({
      device_key: getDeviceKey(),
      ...describeDevice(),
      session_started_at: getDeviceSession().started_at,
    });
  } catch {
    // The next page load bootstraps again.
  }
  window.location.href = destination;
}

export default finishAuth;