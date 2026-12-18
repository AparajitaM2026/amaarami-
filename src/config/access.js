import { redirect } from "@tanstack/react-router";

/**
 * True while anyone can watch without paying. Viewers see ads unless their
 * account is ad-free (server/src/lib/membership.js). Buying a plan stays hidden
 * until an online payment service is connected. Set to false (and
 * ACCESS_MODE=svod on the server) for subscription-only viewing.
 */
export const FREE_ACCESS = true;

/**
 * True while the plans page sells ad-free time (Razorpay or Stripe). The billing
 * and refund policies and the payment pages in admin show with it.
 */
export const SELLS_PLANS = true;

/** For the routes that only exist while plans are sold: go home instead. */
export function redirectWhenFree() {
  if (FREE_ACCESS) throw redirect({ to: "/" });
}
