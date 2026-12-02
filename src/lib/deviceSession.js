/**
 * The identity of the current browser session, kept in sessionStorage so it dies
 * with the tab. It is reset every time a sign-in completes (src/lib/finishAuth.js)
 * and on sign-out, so devices_registerCurrent can tell a session that existed
 * before a device was revoked (end it) from a new sign-in (let it through).
 */
const KEY = "device_session_id";

function createValue() {
  const id =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `sess-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return { id, started_at: new Date().toISOString() };
}

function store(value) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // Private mode: the session simply has no stored id.
  }
  return value;
}

export function getDeviceSession() {
  if (typeof window === "undefined") return { id: "", started_at: "" };
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.id && parsed?.started_at) return parsed;
    }
  } catch {
    // Fall through and start a fresh session.
  }
  return store(createValue());
}

/** A sign-in or a sign-out starts a new session. */
export function resetDeviceSession() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // Nothing stored.
  }
}

export default getDeviceSession;