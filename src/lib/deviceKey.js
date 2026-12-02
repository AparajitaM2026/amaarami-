/**
 * The browser's own device identity. A random key kept in localStorage
 * ("device_key"), mirrored into a long-lived cookie so the platform's sign-out
 * (which can clear storage) never hands the browser a new identity. A stable key
 * means one Device row per browser, across any number of sign-ins.
 */
const KEY = "device_key";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 730; // 2 years

function readCookie() {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(new RegExp(`(?:^|; )${KEY}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : "";
}

function writeCookie(value) {
  if (typeof document === "undefined") return;
  document.cookie = `${KEY}=${encodeURIComponent(value)}; path=/; max-age=${COOKIE_MAX_AGE}; sameSite=Lax`;
}

function createKey() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getDeviceKey() {
  if (typeof window === "undefined") return "";
  const stored = window.localStorage.getItem(KEY) ?? "";
  const cookie = readCookie();
  const key = stored || cookie || createKey();
  // Restore whichever copy went missing (sign-out may clear storage).
  if (stored !== key) window.localStorage.setItem(KEY, key);
  if (cookie !== key) writeCookie(key);
  return key;
}

function browserName(ua) {
  if (/Edg\//.test(ua)) return "Edge";
  if (/OPR\/|Opera/.test(ua)) return "Opera";
  if (/SamsungBrowser/.test(ua)) return "Samsung Internet";
  if (/Firefox\/|FxiOS/.test(ua)) return "Firefox";
  if (/CriOS\/|Chrome\//.test(ua)) return "Chrome";
  if (/Safari\//.test(ua)) return "Safari";
  return "Browser";
}

function osName(ua) {
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return "Android";
  if (/CrOS/.test(ua)) return "ChromeOS";
  if (/Windows/.test(ua)) return "Windows";
  if (/Mac OS X|Macintosh/.test(ua)) return "macOS";
  if (/Linux/.test(ua)) return "Linux";
  return "Device";
}

/** "Chrome on Windows", "Safari on iPhone", … */
export function describeDevice() {
  if (typeof navigator === "undefined") {
    return { device_type: "other", device_name: "Unknown device", platform: "" };
  }
  const ua = navigator.userAgent ?? "";
  const deviceType = /iPad|Tablet/i.test(ua)
    ? "tablet"
    : /Mobi|Android|iPhone/i.test(ua)
      ? "mobile"
      : /TV|SmartTV|AppleTV/i.test(ua)
        ? "tv"
        : "desktop";
  const platform = osName(ua);
  return {
    device_type: deviceType,
    device_name: `${browserName(ua)} on ${platform}`.slice(0, 60),
    platform,
  };
}