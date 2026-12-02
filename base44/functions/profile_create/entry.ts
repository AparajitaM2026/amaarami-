import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  failureResponse,
  readBody,
  createAccountsRepository,
  readNumberSetting,
  normalizeName,
  assertNameAvailable,
  assertProfileLimit,
  assertAvatarAllowed,
  assertMaturityAllowed,
  profileView,
  notFound,
  validation,
} from "../../shared/accounts.ts";
import { createEntitlementReader } from "../../shared/entitlements.ts";

/**
 * profile_create — a new profile on the caller's account.
 *
 * Contract: POST /api/v1/me/profiles → Profile
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function createProfileLogic(repo, user, input) {
  const account = user.account_id ? await repo.getAccount(user.account_id) : await repo.findAccountByOwner(user.id);
  if (!account) throw notFound("This account has not been set up yet.");

  const existing = await repo.listProfiles(account.id);
  // The subscription's plan sets the profile limit; the setting is the fallback
  // for an account with no entitled subscription (a staff preview).
  let max = await readNumberSetting(repo, "profiles.max_per_account");
  if (typeof repo.entitlementForAccount === "function") {
    const entitlement = await repo.entitlementForAccount(account.id);
    if (entitlement.is_entitled) max = entitlement.max_profiles;
  }
  assertProfileLimit(existing.length, max);

  const name = normalizeName(input?.name);
  assertNameAvailable(name, existing);

  const isKids = Boolean(input?.is_kids);
  const avatarId = String(input?.avatar_id ?? "");
  const avatar = avatarId ? await repo.getAvatar(avatarId) : null;
  if (!avatar) throw validation("Choose an avatar.");

  const ratingRows = await repo.listRatings();
  const requested = input?.maturity_rating_id ? await repo.getRating(input.maturity_rating_id) : null;
  const fallback = isKids
    ? [...ratingRows].find((row) => Number(row.min_age ?? 0) <= 7) ?? ratingRows[0]
    : [...ratingRows].sort((left, right) => (right.min_age ?? 0) - (left.min_age ?? 0))[0];
  const rating = requested ?? fallback;

  assertAvatarAllowed(avatar, isKids);
  assertMaturityAllowed(rating, isKids);

  const created = await repo.createProfile({
    account_id: account.id,
    name,
    avatar_id: avatar.id,
    is_kids: isKids,
    maturity_rating_id: rating?.id ?? "",
    ui_language: String(input?.ui_language ?? "en").slice(0, 8),
    audio_language: String(input?.audio_language ?? "").slice(0, 8),
    subtitle_language: String(input?.subtitle_language ?? "").slice(0, 8),
    autoplay_next: input?.autoplay_next !== false,
    autoplay_previews: input?.autoplay_previews !== false,
    is_primary: false,
    pin_failed_attempts: 0,
  });

  await repo.createAudit({
    actor_user_id: user.id,
    actor_role: user.role,
    action: "profile.create",
    entity_type: "Profile",
    entity_id: created.id,
    before: null,
    after: { name, is_kids: isKids },
    occurred_at: new Date().toISOString(),
  });

  return profileView(created, await repo.listAvatars(), ratingRows);
}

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
    const data = await createProfileLogic(repo, user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});