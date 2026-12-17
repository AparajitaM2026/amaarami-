import { prisma } from "./prisma.js";

/**
 * Who watches without ads: an account whose subscription is active and not past
 * its end date. A free trial does not count, so a new viewer sees ads.
 */
export const currentMembership = (now = new Date()) => ({
  status: "active",
  current_period_end: { gt: now },
});

/** The date until which the account has no ads, or null when it has ads. */
export async function adFreeUntil(accountId) {
  if (!accountId) return null;
  const row = await prisma.subscription.findFirst({
    where: { account_id: accountId, ...currentMembership() },
    orderBy: { current_period_end: "desc" },
    select: { current_period_end: true },
  });
  return row?.current_period_end ?? null;
}

/** The state staff see. The database keeps "active" after the last day has passed. */
export function membershipStatus(row, now = new Date()) {
  if (row.status === "canceled") return "cancelled";
  if (row.current_period_end <= now) return "expired";
  return row.status;
}
