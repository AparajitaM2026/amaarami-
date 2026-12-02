import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authenticate,
  failureResponse,
  createAccountsRepository,
  profileView,
  readNumberSetting,
  notFound,
} from "../../shared/accounts.ts";
import { listResult } from "../../shared/list.ts";

/**
 * profiles_listMine — every active profile on the caller's account.
 *
 * Contract: GET /api/v1/me/profiles → ListResult<Profile + avatar + maturity + pin_set>
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export async function listMine(repo, user) {
  const account = user.account_id ? await repo.getAccount(user.account_id) : await repo.findAccountByOwner(user.id);
  if (!account) throw notFound("This account has not been set up yet.");
  const [profileRows, avatarRows, ratingRows, maxProfiles] = await Promise.all([
    repo.listProfiles(account.id),
    repo.listAvatars(),
    repo.listRatings(),
    readNumberSetting(repo, "profiles.max_per_account"),
  ]);
  const items = profileRows.map((row) => profileView(row, avatarRows, ratingRows));
  return { ...listResult(items), max_profiles: maxProfiles, account_id: account.id };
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
    const repo = createRepository(base44);
    const data = await listMine(repo, user);
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});