/**
 * Entitlement reader — the one place a backend function asks "what may this
 * account do?". Plans, streams, profiles and devices all come from the
 * account's entitled subscription; the settings are only a staff-preview
 * fallback.
 */
import { resolveEntitlement } from "./billing.ts";

export const ENTITLED = Object.freeze(["trialing", "active", "past_due", "grace"]);

/** A function that answers the entitlement for one account id. */
export function createEntitlementReader(base44) {
  const db = base44.asServiceRole.entities;
  return async function entitlementForAccount(accountId) {
    if (!accountId) return resolveEntitlement(null, null);
    const rows = await db.Subscription.filter({ account_id: accountId }, "-created_date", 10).catch(
      () => [],
    );
    const subscription = rows.find((row) => ENTITLED.includes(row.status)) ?? null;
    if (!subscription) return resolveEntitlement(null, null);
    const price = await db.PlanPrice.get(subscription.plan_price_id).catch(() => null);
    const plan = price ? await db.Plan.get(price.plan_id).catch(() => null) : null;
    return resolveEntitlement(subscription, plan);
  };
}

export default createEntitlementReader;