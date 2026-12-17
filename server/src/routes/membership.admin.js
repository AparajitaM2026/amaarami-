import { adminStore } from "../lib/adminStore.js";
import { invalid, missing, paged, text, whole } from "../lib/handlers.js";
import { membershipStatus } from "../lib/membership.js";
import { prisma } from "../lib/prisma.js";

/** Staff tools for ad-free access. Every change is written to the audit log. */
const DAY = 86_400_000;
const MAX_DAYS = 3660;

const WITH_DETAILS = {
  account: { include: { users: { select: { email: true } } } },
  plan_price: { include: { plan: true } },
  transactions: { orderBy: { created_at: "desc" } },
};

const shape = (row) => ({
  id: row.id,
  account_id: row.account_id,
  account_email: row.account?.users?.[0]?.email ?? "",
  plan_name: row.plan_price?.plan?.name ?? "",
  status: membershipStatus(row),
  // No payment on record means staff gave it, or the old sign-up offer did.
  source: row.transactions?.some((item) => item.status === "success") ? "paid" : "given",
  current_period_start: row.current_period_start,
  current_period_end: row.current_period_end,
  cancel_at_period_end: row.cancel_at_period_end,
  created_at: row.created_at,
});

function daysFrom(value) {
  const days = whole(value);
  if (!days || days < 1 || days > MAX_DAYS) throw invalid(`Enter between 1 and ${MAX_DAYS} days.`);
  return days;
}

async function findRow(id) {
  const row = await prisma.subscription.findUnique({ where: { id: text(id, 80) }, include: WITH_DETAILS });
  if (!row) throw missing("This subscription no longer exists.");
  return row;
}

export const membershipHandlers = {
  async subscriptions_list({ search, status, page, page_size }) {
    const rows = await prisma.subscription.findMany({ include: WITH_DETAILS, orderBy: { created_at: "desc" } });
    const needle = text(search, 200).toLowerCase();
    const items = rows
      .map(shape)
      .filter((row) => (!status || row.status === status) && (!needle || row.account_email.toLowerCase().includes(needle)));
    return paged(items, { page, page_size });
  },

  async subscription_get({ id }) {
    const row = await findRow(id);
    return {
      subscription: shape(row),
      payments: row.transactions.map((item) => ({
        id: item.id,
        amount_minor: Math.round(item.amount * 100),
        currency: item.currency,
        status: item.status,
        provider: item.provider,
        created_at: item.created_at,
      })),
    };
  },

  async subscription_grantComplimentary({ email, days }, request) {
    const address = text(email, 200).toLowerCase();
    if (!address) throw invalid("Enter the viewer's email.");
    const length = daysFrom(days);
    const user = await prisma.user.findUnique({ where: { email: address }, select: { account_id: true } });
    if (!user?.account_id) throw missing("No account uses this email. The viewer has to sign up first.");
    const price = await prisma.planPrice.findFirst({
      where: { is_active: true, plan: { is_active: true, has_ads: false } },
      orderBy: { price_amount: "desc" },
    });
    if (!price) throw missing("There is no active plan to give.");

    // Days already held are kept: the new ones start after them.
    const current = await prisma.subscription.findFirst({
      where: { account_id: user.account_id, status: "active", current_period_end: { gt: new Date() } },
      orderBy: { current_period_end: "desc" },
    });
    const from = current?.current_period_end ?? new Date();
    const end = new Date(from.getTime() + length * DAY);
    const row = current
      ? await prisma.subscription.update({
          where: { id: current.id },
          data: { current_period_end: end, cancel_at_period_end: false },
          include: WITH_DETAILS,
        })
      : await prisma.subscription.create({
          data: { account_id: user.account_id, plan_price_id: price.id, status: "active", current_period_end: end },
          include: WITH_DETAILS,
        });
    adminStore.addAudit(request.user.email, "subscription.grant", "subscriptions", { id: row.id, days: length });
    return shape(row);
  },

  async subscription_adminExtend({ subscription_id, days }, request) {
    const length = daysFrom(days);
    const row = await findRow(subscription_id);
    // An ended subscription starts again from today.
    const from = row.status === "active" ? Math.max(Date.now(), row.current_period_end.getTime()) : Date.now();
    const updated = await prisma.subscription.update({
      where: { id: row.id },
      data: { status: "active", cancel_at_period_end: false, current_period_end: new Date(from + length * DAY) },
      include: WITH_DETAILS,
    });
    adminStore.addAudit(request.user.email, "subscription.extend", "subscriptions", { id: row.id, days: length });
    return shape(updated);
  },

  async subscription_adminCancel({ subscription_id, reason }, request) {
    const row = await findRow(subscription_id);
    const updated = await prisma.subscription.update({
      where: { id: row.id },
      data: { status: "canceled" },
      include: WITH_DETAILS,
    });
    adminStore.addAudit(request.user.email, "subscription.cancel", "subscriptions", { id: row.id, reason: text(reason, 300) });
    return shape(updated);
  },
};
