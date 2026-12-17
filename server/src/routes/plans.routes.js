import { prisma } from "../lib/prisma.js";
import { requireAdmin, requireAuth } from "../lib/auth.js";

export async function plansRoutes(fastify, options) {
  // Public list of active plans and prices
  fastify.get("/api/v1/plans", async (request, reply) => {
    const plans = await prisma.plan.findMany({
      where: { is_active: true },
      include: {
        prices: {
          where: { is_active: true },
        },
      },
    });

    return reply.send({
      ok: true,
      data: { items: plans },
    });
  });

  // Get active subscription for current user
  fastify.get("/api/v1/subscriptions/current", { preHandler: requireAuth }, async (request, reply) => {
    const user = await prisma.user.findUnique({
      where: { id: request.user.id },
    });

    if (!user || !user.account_id) {
      return reply.send({ ok: true, data: { subscription: null } });
    }

    const sub = await prisma.subscription.findFirst({
      where: {
        account_id: user.account_id,
        status: "active",
      },
      include: {
        plan_price: {
          include: { plan: true },
        },
      },
    });

    return reply.send({ ok: true, data: { subscription: sub } });
  });

  // Subscribe / Checkout simulation
  fastify.post("/api/v1/subscriptions/checkout", { preHandler: requireAdmin }, async (request, reply) => {
    const { plan_price_id, provider = "simulator" } = request.body || {};
    if (!plan_price_id) {
      return reply.status(400).send({
        ok: false,
        error: { code: "validation", message: "plan_price_id is required." },
      });
    }

    const price = await prisma.planPrice.findUnique({
      where: { id: plan_price_id },
      include: { plan: true },
    });

    if (!price) {
      return reply.status(404).send({
        ok: false,
        error: { code: "not_found", message: "Plan price not found." },
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: request.user.id },
    });

    const now = new Date();
    const periodEnd = new Date(now);
    if (price.interval === "year") {
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    } else {
      periodEnd.setMonth(periodEnd.getMonth() + 1);
    }

    // Cancel existing active subscription
    await prisma.subscription.updateMany({
      where: { account_id: user.account_id, status: "active" },
      data: { status: "canceled" },
    });

    // Create new subscription
    const subscription = await prisma.subscription.create({
      data: {
        account_id: user.account_id,
        plan_price_id: price.id,
        status: "active",
        current_period_start: now,
        current_period_end: periodEnd,
      },
    });

    // Create transaction record
    await prisma.transaction.create({
      data: {
        account_id: user.account_id,
        subscription_id: subscription.id,
        amount: price.price_amount,
        currency: price.currency,
        status: "success",
        provider,
        provider_tx_id: `tx_${Date.now()}`,
      },
    });

    return reply.send({
      ok: true,
      data: {
        subscription,
        message: `Subscribed successfully to ${price.plan.name}!`,
      },
    });
  });
}
