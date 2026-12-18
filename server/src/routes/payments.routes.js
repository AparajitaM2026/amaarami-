import { razorpayWebhook, stripeWebhook } from "../lib/payments.js";

/**
 * Payment provider webhooks. Each provider signs the exact bytes it sends, so
 * these routes read the body as raw bytes instead of parsed JSON.
 *
 * Set these addresses in the provider dashboards:
 *   Razorpay: https://amaarami.com/api/v1/payments/razorpay/webhook (events: payment.captured, order.paid)
 *   Stripe:   https://amaarami.com/api/v1/payments/stripe/webhook   (event: checkout.session.completed)
 */
export async function paymentsRoutes(fastify) {
  fastify.addContentTypeParser("application/json", { parseAs: "buffer" }, (_request, body, done) => done(null, body));

  const answer = (handle) => async (request, reply) => {
    try {
      const { status } = await handle(request);
      return reply.status(status).send({ ok: status === 200 });
    } catch (err) {
      request.log.error({ err }, "payment webhook failed");
      // The provider retries later.
      return reply.status(500).send({ ok: false });
    }
  };

  fastify.post(
    "/api/v1/payments/razorpay/webhook",
    answer((request) => razorpayWebhook(request.body, request.headers["x-razorpay-signature"])),
  );
  fastify.post(
    "/api/v1/payments/stripe/webhook",
    answer((request) => stripeWebhook(request.body, request.headers["stripe-signature"])),
  );
}
