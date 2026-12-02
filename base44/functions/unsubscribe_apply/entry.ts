import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, readBody, validation } from "../../shared/accounts.ts";
import { nowIso } from "../../shared/billing.ts";
import { createNotificationRepository, verifyAccountToken } from "../../shared/notifications.ts";
import { maskEmail } from "../../shared/support.ts";

/**
 * unsubscribe_apply — the signed link in every marketing email. No sign-in:
 * the token names the account. Turning it off records the consent withdrawal.
 *
 * Contract: GET/POST /unsubscribe?token=
 * Permission: public (signed token)
 */

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await readBody(req);
    const url = new URL(req.url);
    const token = String(body?.token ?? url.searchParams.get("token") ?? "");
    const accountId = await verifyAccountToken(token);
    if (!accountId) throw validation("This unsubscribe link is invalid or has expired.");

    const repo = createNotificationRepository(base44);
    const account = await repo.getAccount(accountId);
    if (!account) throw validation("This unsubscribe link is no longer valid.");
    const now = nowIso();
    const existing = await repo.getPreference(account.id);
    if (existing) {
      await repo.updatePreference(existing.id, { marketing: false, updated_at: now });
    } else {
      await repo.createPreference({
        account_id: account.id,
        product_updates: true,
        new_releases: true,
        marketing: false,
        updated_at: now,
      });
    }
    await repo.createConsent({
      user_id: account.owner_user_id,
      consent_type: "marketing_email",
      is_granted: false,
      policy_version: "notification-preferences",
      source: "unsubscribe_link",
      recorded_at: now,
    });
    const user = await repo.getUser(account.owner_user_id);
    return Response.json({ ok: true, data: { status: "unsubscribed", email: maskEmail(user?.email ?? "") } });
  } catch (error) {
    return failureResponse(error);
  }
});