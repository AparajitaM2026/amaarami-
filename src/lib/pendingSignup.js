/**
 * The consents chosen on the sign-up form, held in sessionStorage until the first
 * sign-in so account_bootstrap can record them. Cleared once they have been sent.
 */
const KEY = "pending_signup";

export function savePendingSignup(value) {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(KEY, JSON.stringify(value ?? {}));
}

export function readPendingSignup() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearPendingSignup() {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(KEY);
}