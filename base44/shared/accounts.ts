/**
 * Accounts, profiles, devices, consents and legal documents — portable logic and
 * the repository that wraps Base44. Shared by every P05 subscriber function and
 * by the P07 admin functions.
 *
 * The LOGIC section imports nothing: the repository factory receives the client
 * as an argument, so the Node.js API reuses this module untouched.
 */

// ===== LOGIC (portable) =====

export const PROFILE_NAME_MAX = 30;
export const KIDS_MAX_MIN_AGE = 7; // U/A 7+ is the ceiling for a kids profile

export const DEFAULT_SETTINGS = Object.freeze({
  "profiles.max_per_account": 5,
  "devices.max_per_account": 10,
  "pin.max_attempts": 5,
  "pin.lock_minutes": 15,
  "data_requests.due_days": 30,
});

export const CONSENT_TYPES = Object.freeze([
  "terms",
  "privacy",
  "marketing_email",
  "marketing_sms",
]);
export const MARKETING_CONSENTS = Object.freeze(["marketing_email", "marketing_sms"]);
export const DATA_REQUEST_TYPES = Object.freeze(["access", "correction", "deletion"]);
export const DATA_REQUEST_STATUS = Object.freeze(["open", "in_progress", "completed", "rejected"]);
export const DEVICE_TYPES = Object.freeze(["desktop", "mobile", "tablet", "tv", "other"]);
export const LEGAL_DOC_TYPES = Object.freeze(["privacy", "terms", "refund", "grievance", "cookies"]);

export class AccountsError extends Error {
  constructor(code, message, status = 400, details = null) {
    super(message);
    this.name = "AccountsError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export const validation = (message, details = null) =>
  new AccountsError("validation", message, 400, details);
export const unauthenticated = (message = "Sign in to continue.") =>
  new AccountsError("unauthenticated", message, 401);
export const forbidden = (message = "You do not have access to this.", details = null) =>
  new AccountsError("forbidden", message, 403, details);
export const notFound = (message = "Not found.") => new AccountsError("not_found", message, 404);
export const conflict = (message, details = null) =>
  new AccountsError("conflict", message, 409, details);
/** A suspended account: its own code, so the player can show the right screen. */
export const suspendedAccount = (message = "Your account is suspended") =>
  new AccountsError("ACCOUNT_SUSPENDED", message, 403, { reason: "account_suspended" });
export const rateLimited = (message, details = null) =>
  new AccountsError("rate_limited", message, 429, details);
export const serverError = (message) => new AccountsError("server", message, 500);

/** The JSON answer for any thrown value. */
export function failureResponse(error) {
  if (error instanceof AccountsError) {
    return Response.json(
      { ok: false, error: { code: error.code, message: error.message, details: error.details } },
      { status: error.status },
    );
  }
  const coded = error?.code && error?.status ? error : null;
  if (coded) {
    return Response.json(
      { ok: false, error: { code: coded.code, message: coded.message ?? "Request failed." } },
      { status: coded.status },
    );
  }
  console.error("accounts function failed", error?.message);
  return Response.json(
    { ok: false, error: { code: "server", message: error?.message ?? "The request failed." } },
    { status: 500 },
  );
}

/** The signed-in user, or a 401. */
export async function authenticate(base44) {
  const user = await base44.auth.me().catch(() => null);
  if (!user) throw unauthenticated();
  return user;
}

export function readBody(req) {
  if (req.method === "GET" || req.method === "HEAD") return Promise.resolve({});
  return req.json().catch(() => ({}));
}

export function normalizeName(value) {
  const name = String(value ?? "").trim().replace(/\s+/g, " ");
  if (!name) throw validation("Enter a profile name.");
  if (name.length > PROFILE_NAME_MAX) {
    throw validation(`Profile names are limited to ${PROFILE_NAME_MAX} characters.`);
  }
  return name;
}

export function assertNameAvailable(name, profiles, ignoreId = null) {
  const taken = profiles.some(
    (row) => row.id !== ignoreId && String(row.name ?? "").toLowerCase() === name.toLowerCase(),
  );
  if (taken) throw conflict("Another profile on this account already uses that name.");
}

export function assertProfileLimit(count, max) {
  if (count >= max) {
    throw conflict(`An account can have ${max} profiles.`, { max_profiles: max });
  }
}

/** Slots on one account: at most five active profiles. */
export const DEFAULT_PROFILE_LIMIT = 5;

/** An archived profile keeps its rows but frees its slot. */
export function isActiveProfile(row) {
  return !row.deleted_at && row.is_archived !== true;
}

/** How much history a profile carries — the duplicate with more of it is the one kept. */
export function profileWeight(counts = {}) {
  return (counts.progress ?? 0) + (counts.watchlist ?? 0) + (counts.ratings ?? 0);
}

/**
 * Same-name profiles on one account, each group with its keeper first: most
 * history, then the oldest row.
 */
export function duplicateProfileGroups(profiles, countsOf) {
  const groups = new Map();
  for (const row of profiles) {
    const key = String(row.name ?? "").trim().toLowerCase();
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  const out = [];
  for (const rows of groups.values()) {
    if (rows.length < 2) continue;
    out.push(
      [...rows].sort((left, right) => {
        const byWeight = profileWeight(countsOf(right)) - profileWeight(countsOf(left));
        if (byWeight !== 0) return byWeight;
        return String(left.created_date ?? "").localeCompare(String(right.created_date ?? ""));
      }),
    );
  }
  return out;
}

/** Over the limit: keep the most recently used, archive the rest (never deleted). */
export function profilesOverLimit(profiles, max, lastUsedOf) {
  if (profiles.length <= max) return { keep: profiles, archive: [] };
  const ranked = [...profiles].sort((left, right) => {
    const byLastUse = String(lastUsedOf(right) ?? "").localeCompare(String(lastUsedOf(left) ?? ""));
    if (byLastUse !== 0) return byLastUse;
    return String(right.created_date ?? "").localeCompare(String(left.created_date ?? ""));
  });
  return { keep: ranked.slice(0, max), archive: ranked.slice(max) };
}

export function assertKidsNotLifted(existing, nextIsKids) {
  if (existing?.is_kids && nextIsKids === false) {
    throw forbidden("A kids profile cannot be changed into an adult profile.");
  }
}

export function assertMaturityAllowed(rating, isKids) {
  if (!rating) return;
  if (isKids && Number(rating.min_age ?? 0) > KIDS_MAX_MIN_AGE) {
    throw validation("A kids profile can only use U or U/A 7+ maturity.");
  }
}

export function assertAvatarAllowed(avatar, isKids) {
  if (!avatar || avatar.is_active === false) throw validation("Choose an avatar.");
  if (isKids && !avatar.is_kids_safe) {
    throw validation("A kids profile can only use a kids-safe avatar.");
  }
}

/** Profile row for the browser: never the PIN hash. */
export function profileView(row, avatars = [], ratings = []) {
  const { pin_hash, ...rest } = row;
  const avatar = avatars.find((item) => item.id === row.avatar_id) ?? null;
  const rating = ratings.find((item) => item.id === row.maturity_rating_id) ?? null;
  return {
    ...rest,
    pin_set: Boolean(pin_hash),
    avatar_url: avatar?.image_url ?? "",
    avatar: avatar ? { id: avatar.id, name: avatar.name, image_url: avatar.image_url } : null,
    maturity_rating: rating ? { id: rating.id, code: rating.code, min_age: rating.min_age } : null,
  };
}

/** One of the caller's own profiles, or notFound / forbidden. */
export async function findOwnProfile(repo, user, profileId) {
  const profile = await repo.getProfile(String(profileId ?? ""));
  if (!profile || profile.deleted_at) throw notFound("That profile no longer exists.");
  const account = await repo.getAccount(profile.account_id);
  if (!account || account.owner_user_id !== user.id) {
    throw forbidden("That profile is not on your account.");
  }
  return { profile, account };
}

export function latestConsents(rows) {
  const map = {};
  const ordered = [...(Array.isArray(rows) ? rows : [])].sort(
    (left, right) => Date.parse(right.recorded_at ?? 0) - Date.parse(left.recorded_at ?? 0),
  );
  for (const row of ordered) {
    if (!map[row.consent_type]) map[row.consent_type] = row;
  }
  return map;
}

/* ---- PIN ---- */

function toBase64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export function assertPin(pin) {
  const value = String(pin ?? "").trim();
  if (!/^\d{4}$/.test(value)) throw validation("A PIN is exactly 4 digits.");
  return value;
}

export const PIN_ITERATIONS = 100000;

async function derive(pin, salt, iterations = PIN_ITERATIONS) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    256,
  );
  return new Uint8Array(bits);
}

/** "salt:hash" — PBKDF2-SHA256, 100,000 iterations, random 16-byte salt. */
export async function hashPin(pin) {
  const value = assertPin(pin);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const derived = await derive(value, salt);
  return `${toBase64(salt)}:${toBase64(derived)}`;
}

function safeEqual(left, right) {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let index = 0; index < left.length; index += 1) diff |= left[index] ^ right[index];
  return diff === 0;
}

/** Constant-time comparison of a candidate PIN against a stored "salt:hash". */
export async function verifyPinHash(stored, pin) {
  const parts = String(stored ?? "").split(":");
  if (parts.length !== 2) return false;
  let salt;
  try {
    salt = fromBase64(parts[0]);
  } catch {
    return false;
  }
  const candidate = await derive(String(pin ?? ""), salt);
  return safeEqual(candidate, fromBase64(parts[1]));
}

export function pinLockRemaining(profile, now = Date.now()) {
  const until = profile?.pin_locked_until ? Date.parse(profile.pin_locked_until) : Number.NaN;
  if (!Number.isFinite(until) || until <= now) return 0;
  return until - now;
}

/** The patch a wrong PIN writes, plus the error to throw afterwards. */
export function failedPinAttemptPatch(profile, maxAttempts, lockMinutes, now = Date.now()) {
  const attempts = Number(profile?.pin_failed_attempts ?? 0) + 1;
  if (attempts >= maxAttempts) {
    const lockedUntil = new Date(now + lockMinutes * 60 * 1000).toISOString();
    return {
      patch: { pin_failed_attempts: attempts, pin_locked_until: lockedUntil },
      error: rateLimited("Too many wrong PINs. Try again later.", {
        locked_until: lockedUntil,
        attempts,
      }),
    };
  }
  return {
    patch: { pin_failed_attempts: attempts },
    error: validation("That PIN is not correct.", {
      attempts,
      remaining: maxAttempts - attempts,
    }),
  };
}

/* ---- legal ---- */

export function pickPublishedDocument(rows, languageCode = "en") {
  const published = (Array.isArray(rows) ? rows : [])
    .filter((row) => Boolean(row.published_at))
    .sort((left, right) => Date.parse(right.published_at) - Date.parse(left.published_at));
  if (!published.length) return null;
  return published.find((row) => row.language_code === languageCode) ?? published.find((row) => row.language_code === "en") ?? published[0];
}

export function nextDraftVersion(rows) {
  const numbers = (Array.isArray(rows) ? rows : [])
    .map((row) => String(row.version ?? ""))
    .map((version) => Number((version.match(/(\d+)\s*$/) ?? [])[1] ?? 0))
    .filter((value) => Number.isFinite(value));
  const highest = numbers.length ? Math.max(...numbers) : 0;
  return `draft-${highest + 1}`;
}

export function auditEntry(user, req, { action, entity_type, entity_id = "", before = null, after = null }) {
  return {
    actor_user_id: user.id,
    actor_role: user.role,
    view_as_role: user.view_as_role_name ?? "",
    action,
    entity_type,
    entity_id,
    before,
    after,
    ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim(),
    occurred_at: new Date().toISOString(),
  };
}

// ===== REPOSITORY (Base44, injected client) =====

export function createAccountsRepository(base44) {
  const db = base44.asServiceRole.entities;
  const users = db.User;
  const accounts = db.Account;
  const billing = db.BillingEntity;
  const profiles = db.Profile;
  const devices = db.Device;
  const consents = db.ConsentRecord;
  const dataRequests = db.DataRequest;
  const legal = db.LegalDocument;
  const avatars = db.Avatar;
  const ratings = db.MaturityRating;
  const settings = db.SystemSetting;
  const auditLog = db.AuditLog;
  const markets = db.Market;

  return {
    /* users */
    getUser(id) {
      return users.get(id).catch(() => null);
    },
    async findUserByEmail(email) {
      const rows = await users.filter({ email: String(email ?? "").trim().toLowerCase() }, "-created_date", 1);
      return rows[0] ?? null;
    },
    updateUser(id, patch) {
      return users.update(id, patch);
    },
    async listUsersByIds(ids) {
      const unique = [...new Set((ids ?? []).filter(Boolean))];
      if (!unique.length) return [];
      return users.filter({ id: { $in: unique } }, "-created_date", 200);
    },

    /* accounts + billing */
    async findAccountByOwner(ownerUserId) {
      const rows = await accounts.filter({ owner_user_id: ownerUserId }, "-created_date", 100);
      // A merged row is history only: the account of record is the one it points to.
      return rows.find((row) => (row.status ?? "active") !== "merged") ?? null;
    },
    getAccount(id) {
      return accounts.get(id).catch(() => null);
    },
    createAccount(data) {
      return accounts.create(data);
    },
    updateAccount(id, patch) {
      return accounts.update(id, patch);
    },
    async findBillingByName(legalName) {
      const rows = await billing.filter({ legal_name: legalName }, "-created_date", 1);
      return rows[0] ?? null;
    },
    getBilling(id) {
      return billing.get(id).catch(() => null);
    },
    createBilling(data) {
      return billing.create(data);
    },
    async listBilling() {
      return billing.filter({}, "legal_name", 50);
    },

    /* profiles */
    async listProfiles(accountId, { includeDeleted = false } = {}) {
      const rows = await profiles.filter({ account_id: accountId }, "created_date", 50);
      // Archived profiles hold no slot and are never offered on "Who's watching".
      return includeDeleted ? rows : rows.filter(isActiveProfile);
    },
    getProfile(id) {
      return profiles.get(id).catch(() => null);
    },
    createProfile(data) {
      return profiles.create(data);
    },
    updateProfile(id, patch) {
      return profiles.update(id, patch);
    },

    /* devices */
    async listDevices(accountId) {
      return devices.filter({ account_id: accountId }, "-last_seen_at", 100);
    },
    async findDevice(accountId, deviceKey) {
      const rows = await devices.filter({ account_id: accountId, device_key: deviceKey }, "-created_date", 1);
      return rows[0] ?? null;
    },
    /**
     * The account's row for this same browser, matched on its reported type and
     * platform. Used only when the browser's own key is unknown (a wiped key),
     * so a re-issued key adopts the existing row instead of adding another.
     */
    async findDeviceByFingerprint(accountId, match) {
      const rows = await devices.filter(
        { account_id: accountId, device_type: match.device_type, platform: match.platform },
        "-last_seen_at",
        10,
      );
      return rows.find((row) => row.status !== "revoked") ?? null;
    },
    deleteDevice(id) {
      return devices.delete(id);
    },
    getDevice(id) {
      return devices.get(id).catch(() => null);
    },
    createDevice(data) {
      return devices.create(data);
    },
    updateDevice(id, patch) {
      return devices.update(id, patch);
    },

    /* consents */
    async listConsents(userId) {
      return consents.filter({ user_id: userId }, "-recorded_at", 100);
    },
    createConsent(data) {
      return consents.create(data);
    },

    /* data requests */
    async listDataRequests(query, limit = 200) {
      return dataRequests.filter(query, "-created_date", limit);
    },
    getDataRequest(id) {
      return dataRequests.get(id).catch(() => null);
    },
    createDataRequest(data) {
      return dataRequests.create(data);
    },
    updateDataRequest(id, patch) {
      return dataRequests.update(id, patch);
    },

    /* legal */
    async listLegal(query = {}) {
      return legal.filter(query, "-created_date", 200);
    },
    getLegal(id) {
      return legal.get(id).catch(() => null);
    },
    createLegal(data) {
      return legal.create(data);
    },
    updateLegal(id, patch) {
      return legal.update(id, patch);
    },

    /* avatars + ratings */
    async listAvatars() {
      return avatars.filter({}, "sort_order", 100);
    },
    getAvatar(id) {
      return avatars.get(id).catch(() => null);
    },
    createAvatar(data) {
      return avatars.create(data);
    },
    updateAvatar(id, patch) {
      return avatars.update(id, patch);
    },
    async listRatings() {
      return ratings.filter({}, "sort_order", 50);
    },
    getRating(id) {
      return ratings.get(id).catch(() => null);
    },

    /* settings */
    async getSetting(key) {
      const rows = await settings.filter({ key }, "-created_date", 1);
      return rows[0] ?? null;
    },

    /* markets */
    async listMarkets() {
      return markets.filter({}, "sort_order", 100);
    },
    getMarket(id) {
      return markets.get(id).catch(() => null);
    },
    async findMarketByCode(code) {
      const rows = await markets.filter({ code }, "-created_date", 1);
      return rows[0] ?? null;
    },
    createMarket(data) {
      return markets.create(data);
    },
    updateMarket(id, patch) {
      return markets.update(id, patch);
    },

    /* audit */
    createAudit(entry) {
      return auditLog.create(entry);
    },
  };
}

/** A numeric setting with a default from DEFAULT_SETTINGS. */
export async function readNumberSetting(repo, key) {
  const fallback = DEFAULT_SETTINGS[key];
  const row = await repo.getSetting(key);
  const value = Number(row?.value);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export async function readSettingValue(repo, key, fallback = "") {
  const row = await repo.getSetting(key);
  return row?.value ?? fallback;
}