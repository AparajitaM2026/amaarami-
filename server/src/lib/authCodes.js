import fs from "fs";
import path from "path";
import crypto from "crypto";

/**
 * One-time codes for email verification and password reset.
 *
 * Only a SHA-256 hash of each code is stored, in server/data/auth_codes.json
 * (git-ignored), so a leaked file cannot be replayed. Codes expire, allow a
 * limited number of wrong guesses, and are deleted once used.
 */
const DATA_FILE = path.resolve(process.cwd(), "data", "auth_codes.json");

export const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour
const MAX_ATTEMPTS = 5;
export const RESEND_COOLDOWN_MS = 30 * 1000;

const hash = (value) => crypto.createHash("sha256").update(String(value)).digest("hex");

function load() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch {
    return { otp: {}, reset: {} };
  }
}

function save(data) {
  const now = Date.now();
  // Drop anything expired so the file never grows without bound.
  for (const bucket of ["otp", "reset"]) {
    for (const [key, row] of Object.entries(data[bucket] ?? {})) {
      if (row.expires_at < now) delete data[bucket][key];
    }
  }
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
}

/** A fresh 6-digit verification code for this email (replaces any earlier one). */
export function issueOtp(email) {
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  const data = load();
  data.otp ??= {};
  data.otp[email] = { hash: hash(code), expires_at: Date.now() + OTP_TTL_MS, attempts: 0, issued_at: Date.now() };
  save(data);
  return code;
}

/** Milliseconds until another code may be sent to this email (0 = now). */
export function otpCooldown(email) {
  const row = load().otp?.[email];
  if (!row?.issued_at) return 0;
  return Math.max(0, row.issued_at + RESEND_COOLDOWN_MS - Date.now());
}

/** "ok" | "invalid" | "expired" | "locked" — a correct code is consumed. */
export function checkOtp(email, code) {
  const data = load();
  const row = data.otp?.[email];
  if (!row) return "expired";
  if (row.expires_at < Date.now()) {
    delete data.otp[email];
    save(data);
    return "expired";
  }
  if (row.attempts >= MAX_ATTEMPTS) return "locked";
  const given = Buffer.from(hash(String(code ?? "").trim()));
  const expected = Buffer.from(row.hash);
  if (given.length === expected.length && crypto.timingSafeEqual(given, expected)) {
    delete data.otp[email];
    save(data);
    return "ok";
  }
  row.attempts += 1;
  save(data);
  return row.attempts >= MAX_ATTEMPTS ? "locked" : "invalid";
}

/** A long random password-reset token for this user; only its hash is kept. */
export function issueResetToken(userId) {
  const token = crypto.randomBytes(32).toString("base64url");
  const data = load();
  data.reset ??= {};
  // One live reset link per user.
  for (const [key, row] of Object.entries(data.reset)) {
    if (row.user_id === userId) delete data.reset[key];
  }
  data.reset[hash(token)] = { user_id: userId, expires_at: Date.now() + RESET_TTL_MS };
  save(data);
  return token;
}

/** The user id the token belongs to, consuming the token; null if invalid or expired. */
export function consumeResetToken(token) {
  if (!token) return null;
  const data = load();
  const key = hash(token);
  const row = data.reset?.[key];
  if (!row) return null;
  delete data.reset[key];
  save(data);
  return row.expires_at >= Date.now() ? row.user_id : null;
}
