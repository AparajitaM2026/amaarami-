import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import { failureResponse, forbidden, readBody, validation } from "../../shared/accounts.ts";
import { nowIso } from "../../shared/billing.ts";
import { createNotificationRepository } from "../../shared/notifications.ts";
import { createSupportRepository } from "../../shared/support.ts";

/**
 * notificationPreferences — the account's own notification settings. Turning
 * marketing off (here or from an unsubscribe link) records the withdrawal on
 * ConsentRecord; turning it on records the grant.
 *
 * Contract: /api/v1/me/notification-preferences
 * Permission: signed_in
 */

// ===== LOGIC (portable) =====
export const DEFAULT_PREFERENCES = Object.freeze({
  product_updates: true,
  new_releases: true,
  marketing: false,
});

export function normalizePreferences(input, current = DEFAULT_PREFERENCES) {
  const next = { ...DEFAULT_PREFERENCES, ...(current ?? {}) };
  for (const key of Object.keys(DEFAULT_PREFERENCES)) {
    if (typeof input?.[key] === "boolean") next[key] = input[key];
  }
  return next;
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user?.id) throw forbidden("Sign in to change your notifications.");
    const body = await readBody(req);
    const action = String(body?.action ?? "get");
    const support = createSupportRepository(base44);
    const account = await support.findAccountByOwner(user.id);
    if (!account) throw forbidden("No account is linked to this sign-in.");
    const repo = createNotificationRepository(base44);
    const existing = await repo.getPreference(account.id);

    if (action === "get") {
      return Response.json({
        ok: true,
        data: {
          preferences: existing ? normalizePreferences(existing, existing) : { ...DEFAULT_PREFERENCES },
          updated_at: existing?.updated_at ?? "",
        },
      });
    }

    if (action === "save") {
      const previous = existing ? normalizePreferences(existing, existing) : { ...DEFAULT_PREFERENCES };
      const next = normalizePreferences(body, previous);
      const now = nowIso();
      const saved = existing
        ? await repo.updatePreference(existing.id, { ...next, updated_at: now })
        : await repo.createPreference({ account_id: account.id, ...next, updated_at: now });

      if (next.marketing !== previous.marketing) {
        await repo.createConsent({
          user_id: account.owner_user_id,
          consent_type: "marketing_email",
          is_granted: next.marketing,
          policy_version: "notification-preferences",
          source: "account_preferences",
          recorded_at: now,
        });
      }

      return Response.json({ ok: true, data: { preferences: normalizePreferences(saved, saved), updated_at: now } });
    }

    throw validation("Unknown action.");
  } catch (error) {
    return failureResponse(error);
  }
});