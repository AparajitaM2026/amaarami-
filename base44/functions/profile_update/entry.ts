import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  failureResponse,
  readBody,
  createAccountsRepository,
  normalizeName,
  assertNameAvailable,
  assertAvatarAllowed,
  assertMaturityAllowed,
  assertKidsNotLifted,
  profileView,
  forbidden,
  notFound,
  validation,
} from "../../shared/accounts.ts";

/**
 * profile_update — edit one profile on the caller's account.
 *
 * Contract: PATCH /api/v1/me/profiles/{id} → Profile
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function findOwnProfile(repo, user, profileId) {
  const profile = await repo.getProfile(profileId);
  if (!profile || profile.deleted_at) throw notFound("That profile no longer exists.");
  const account = await repo.getAccount(profile.account_id);
  if (!account || account.owner_user_id !== user.id) throw forbidden("That profile is not on your account.");
  return { profile, account };
}

export async function updateProfileLogic(repo, user, input) {
  const { profile, account } = await findOwnProfile(repo, user, String(input?.id ?? ""));
  const siblings = await repo.listProfiles(account.id);

  const isKids = input?.is_kids === undefined ? profile.is_kids : Boolean(input.is_kids);
  assertKidsNotLifted(profile, isKids);

  const patch = {};
  if (input?.name !== undefined) {
    patch.name = normalizeName(input.name);
    assertNameAvailable(patch.name, siblings, profile.id);
  }

  const avatarRows = await repo.listAvatars();
  if (input?.avatar_id !== undefined) {
    const avatar = await repo.getAvatar(input.avatar_id);
    assertAvatarAllowed(avatar, isKids);
    patch.avatar_id = avatar.id;
  }

  const ratingRows = await repo.listRatings();
  const ratingId = input?.maturity_rating_id ?? profile.maturity_rating_id;
  const rating = ratingId ? await repo.getRating(ratingId) : null;
  assertMaturityAllowed(rating, isKids);
  if (input?.maturity_rating_id !== undefined) patch.maturity_rating_id = rating?.id ?? "";

  if (input?.is_kids !== undefined) patch.is_kids = isKids;
  if (input?.ui_language !== undefined) patch.ui_language = String(input.ui_language).slice(0, 8) || "en";
  if (input?.audio_language !== undefined) patch.audio_language = String(input.audio_language).slice(0, 8);
  if (input?.subtitle_language !== undefined) patch.subtitle_language = String(input.subtitle_language).slice(0, 8);
  if (input?.autoplay_next !== undefined) patch.autoplay_next = Boolean(input.autoplay_next);
  if (input?.autoplay_previews !== undefined) patch.autoplay_previews = Boolean(input.autoplay_previews);

  if (!Object.keys(patch).length) throw validation("Nothing to change.");

  const updated = await repo.updateProfile(profile.id, patch);
  return profileView(updated, avatarRows, ratingRows);
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createAccountsRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await authenticate(base44);
    const body = await readBody(req);
    const repo = createRepository(base44);
    const data = await updateProfileLogic(repo, user, body);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});