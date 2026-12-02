import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { authzFailure, createAuthzRepository, requirePermission } from "../../shared/authz.ts";
import {
  failureResponse,
  createAccountsRepository,
  profileView,
  validation,
  notFound,
} from "../../shared/accounts.ts";

/**
 * admin_accountLookup — one subscriber's account, profiles and devices by email.
 *
 * Contract: GET /api/v1/admin/accounts?email= → { user, account, billing, profiles, devices }
 * Permission: profiles_devices.view
 */

// ===== LOGIC (portable) =====
export async function lookupAccount(repo, input) {
  const email = String(input?.email ?? "").trim().toLowerCase();
  if (!email) throw validation("Enter the subscriber's email.");
  const user = await repo.findUserByEmail(email);
  if (!user) throw notFound("No user has that email.");
  const account = user.account_id ? await repo.getAccount(user.account_id) : await repo.findAccountByOwner(user.id);
  if (!account) throw notFound("That user has no account yet.");

  const [billing, profileRows, deviceRows, avatarRows, ratingRows] = await Promise.all([
    repo.getBilling(account.billing_entity_id),
    repo.listProfiles(account.id),
    repo.listDevices(account.id),
    repo.listAvatars(),
    repo.listRatings(),
  ]);

  return {
    user: {
      id: user.id,
      email: user.email,
      full_name: user.full_name ?? "",
      phone: user.phone ?? "",
      user_type: user.user_type ?? "subscriber",
      status: user.status ?? "active",
      last_login_at: user.last_login_at ?? null,
    },
    account,
    billing: billing ? { legal_name: billing.legal_name, tax_id: billing.tax_id, country: billing.country } : null,
    profiles: profileRows.map((row) => profileView(row, avatarRows, ratingRows)),
    devices: deviceRows,
  };
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  return createAccountsRepository(base44);
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    try {
      await requirePermission(createAuthzRepository(base44), user, "profiles_devices", "view");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }
    const url = new URL(req.url);
    const repo = createRepository(base44);
    const data = await lookupAccount(repo, { email: url.searchParams.get("email") ?? "" });
    return Response.json({ ok: true, data });
  } catch (error) {
    return failureResponse(error);
  }
});