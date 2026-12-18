import crypto from "crypto";
import { prisma } from "./prisma.js";
import { HandlerError, invalid, missing } from "./handlers.js";

/**
 * Online payments through Razorpay (India, INR) and Stripe (other currencies).
 *
 * A purchase is a one-time payment for one period (a month or a year) of
 * ad-free viewing; nothing renews by itself. Paying again adds the new period
 * after the days already paid for.
 *
 * The keys live only in server/.env:
 *   RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET (optional)
 *   STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET (optional)
 *   SITE_URL (for example https://amaarami.com), where Stripe sends the viewer back
 * A provider without keys is simply not offered.
 */

const env = (name) => String(process.env[name] || "").trim();
const SITE_URL = () => (env("SITE_URL") || "https://amaarami.com").replace(/\/+$/, "");

export const configured = () => ({
  razorpay: Boolean(env("RAZORPAY_KEY_ID") && env("RAZORPAY_KEY_SECRET")),
  stripe: Boolean(env("STRIPE_SECRET_KEY")),
});

/** Razorpay for rupees, Stripe for everything else; either one stands in when the other has no keys. */
export function providerFor(currency) {
  const on = configured();
  const order = String(currency).toUpperCase() === "INR" ? ["razorpay", "stripe"] : ["stripe", "razorpay"];
  return order.find((name) => on[name]) || null;
}

/** What the plans page needs to know. */
export function paymentOptions(currency) {
  const provider = providerFor(currency);
  return { enabled: Boolean(provider), provider };
}

const unavailable = () => new HandlerError(503, "payments_unavailable", "Online payment is not available yet.");
const failed = (message) => new HandlerError(402, "payment_failed", message);
const minor = (price) => Math.round(Number(price.price_amount) * 100);
const PERIOD_DAYS = { month: 30, year: 365 };

/* ------------------------------- providers ------------------------------- */

async function razorpay(method, path, body) {
  const auth = Buffer.from(`${env("RAZORPAY_KEY_ID")}:${env("RAZORPAY_KEY_SECRET")}`).toString("base64");
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    method,
    headers: { authorization: `Basic ${auth}`, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw failed(data?.error?.description || "Razorpay did not accept the request.");
  return data;
}

/** Stripe takes form fields; nested objects become a[b][c]=value. */
function formFields(value, prefix = "", out = new URLSearchParams()) {
  for (const [key, item] of Object.entries(value)) {
    const name = prefix ? `${prefix}[${key}]` : key;
    if (item && typeof item === "object") formFields(item, name, out);
    else if (item !== undefined && item !== null) out.append(name, String(item));
  }
  return out;
}

async function stripe(method, path, body) {
  const response = await fetch(`https://api.stripe.com/v1${path}`, {
    method,
    headers: {
      authorization: `Bearer ${env("STRIPE_SECRET_KEY")}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: body ? formFields(body).toString() : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw failed(data?.error?.message || "Stripe did not accept the request.");
  return data;
}

const sameText = (a, b) => {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};
const hmac = (secret, text) => crypto.createHmac("sha256", secret).update(text).digest("hex");

/* ------------------------------- the order ------------------------------- */

async function buyer(request) {
  if (!request?.user?.id) throw new HandlerError(401, "unauthenticated", "Please sign in.");
  const user = await prisma.user.findUnique({ where: { id: request.user.id } });
  if (!user?.account_id) throw invalid("This sign-in has no viewer account.");
  return user;
}

async function priceById(id) {
  const price = await prisma.planPrice.findUnique({ where: { id: String(id || "") }, include: { plan: true } });
  if (!price || price.is_active === false || price.plan?.is_active === false) {
    throw missing("That plan is not on sale.");
  }
  if (!PERIOD_DAYS[price.interval]) throw invalid("That plan has no monthly or yearly period.");
  return price;
}

/** Starts a payment. Razorpay opens on the page; Stripe sends the viewer to its own page. */
export async function createCheckout({ plan_price_id }, request) {
  const user = await buyer(request);
  const price = await priceById(plan_price_id);
  const provider = providerFor(price.currency);
  if (!provider) throw unavailable();
  const amount = minor(price);
  const label = `${price.plan.name} (${price.interval === "year" ? "1 year" : "1 month"})`;
  const notes = { account_id: user.account_id, plan_price_id: price.id };

  if (provider === "razorpay") {
    const order = await razorpay("POST", "/orders", {
      amount,
      currency: price.currency,
      receipt: `aa_${Date.now()}`,
      notes,
    });
    return {
      provider,
      key_id: env("RAZORPAY_KEY_ID"),
      order_id: order.id,
      amount_minor: amount,
      currency: price.currency,
      description: label,
      prefill: { email: user.email || "", name: user.full_name || user.name || "" },
    };
  }

  const back = `${SITE_URL()}/checkout/${encodeURIComponent(price.id)}`;
  const session = await stripe("POST", "/checkout/sessions", {
    mode: "payment",
    success_url: `${back}/success?provider=stripe&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${back}/failed?provider=stripe`,
    client_reference_id: user.account_id,
    customer_email: user.email || undefined,
    metadata: notes,
    payment_intent_data: { metadata: notes },
    line_items: [
      {
        quantity: 1,
        price_data: { currency: price.currency.toLowerCase(), unit_amount: amount, product_data: { name: `AmaarAmi ${label}` } },
      },
    ],
  });
  return { provider, url: session.url, session_id: session.id, amount_minor: amount, currency: price.currency };
}

/* ------------------------------ activation ------------------------------ */

// One payment may be reported twice at once (the page and the webhook): the second waits for the first.
const running = new Map();

/**
 * Gives the account its paid period once. A payment already recorded returns
 * the subscription it made, so repeats are harmless.
 */
export function activate({ account_id, plan_price_id, provider, payment_id, amount_minor, currency }, now = new Date()) {
  const key = `${provider}:${payment_id}`;
  if (!running.has(key)) {
    const work = (async () => {
      const done = await prisma.transaction.findFirst({
        where: { provider, provider_tx_id: payment_id, status: "success" },
        include: { subscription: true },
      });
      if (done) return done.subscription;
      const price = await prisma.planPrice.findUnique({ where: { id: plan_price_id } });
      if (!price) throw missing("That plan is not on sale.");
      if (amount_minor !== minor(price) || String(currency).toUpperCase() !== price.currency.toUpperCase()) {
        throw failed("The amount paid does not match the plan price.");
      }
      // The new period starts after the days already paid for.
      const current = await prisma.subscription.findMany({
        where: { account_id, status: "active", current_period_end: { gt: now } },
      });
      const from = new Date(Math.max(now.getTime(), ...current.map((row) => row.current_period_end.getTime())));
      const end = new Date(from.getTime() + PERIOD_DAYS[price.interval] * 86_400_000);
      return prisma.$transaction(async (tx) => {
        if (current.length) {
          await tx.subscription.updateMany({ where: { id: { in: current.map((row) => row.id) } }, data: { status: "canceled" } });
        }
        const subscription = await tx.subscription.create({
          data: { account_id, plan_price_id, status: "active", current_period_start: now, current_period_end: end },
        });
        await tx.transaction.create({
          data: {
            account_id,
            subscription_id: subscription.id,
            amount: amount_minor / 100,
            currency: price.currency,
            status: "success",
            provider,
            provider_tx_id: payment_id,
          },
        });
        return subscription;
      });
    })().finally(() => running.delete(key));
    running.set(key, work);
  }
  return running.get(key);
}

/* ---------------------------- confirmation ---------------------------- */

/** The page reports a finished payment; the provider is asked whether it really was paid. */
export async function confirmCheckout(payload, request) {
  const user = await buyer(request);
  let paid;
  if (payload.provider === "razorpay") paid = await paidRazorpay(payload);
  else if (payload.provider === "stripe") paid = await paidStripe(payload.session_id);
  else throw invalid("Unknown payment provider.");
  if (paid.account_id !== user.account_id) throw failed("This payment belongs to another account.");
  const subscription = await activate(paid);
  return { status: "paid", ad_free_until: subscription.current_period_end.toISOString() };
}

async function paidRazorpay({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) {
  if (!configured().razorpay) throw unavailable();
  const expected = hmac(env("RAZORPAY_KEY_SECRET"), `${razorpay_order_id}|${razorpay_payment_id}`);
  if (!razorpay_signature || !sameText(expected, razorpay_signature)) throw failed("The payment could not be verified.");
  const order = await razorpay("GET", `/orders/${encodeURIComponent(razorpay_order_id)}`);
  const payment = await razorpay("GET", `/payments/${encodeURIComponent(razorpay_payment_id)}`);
  if (payment.order_id !== order.id || payment.status !== "captured") {
    throw failed("The payment is not complete.");
  }
  return {
    account_id: order.notes?.account_id,
    plan_price_id: order.notes?.plan_price_id,
    provider: "razorpay",
    payment_id: payment.id,
    amount_minor: Number(payment.amount),
    currency: payment.currency,
  };
}

async function paidStripe(sessionId) {
  if (!configured().stripe) throw unavailable();
  if (!/^cs_[A-Za-z0-9_]+$/.test(String(sessionId || ""))) throw invalid("Unknown payment.");
  const session = await stripe("GET", `/checkout/sessions/${sessionId}`);
  if (session.payment_status !== "paid") throw failed("The payment is not complete.");
  return {
    account_id: session.metadata?.account_id,
    plan_price_id: session.metadata?.plan_price_id,
    provider: "stripe",
    payment_id: session.payment_intent || session.id,
    amount_minor: Number(session.amount_total),
    currency: session.currency,
  };
}

/* ------------------------------- webhooks ------------------------------- */

/**
 * Backup for a viewer who closes the page before it reports the payment.
 * Each provider signs the raw body with its webhook secret.
 */
export async function razorpayWebhook(raw, signature) {
  const secret = env("RAZORPAY_WEBHOOK_SECRET");
  if (!secret || !signature || !sameText(hmac(secret, raw), signature)) return { status: 400 };
  const event = JSON.parse(raw.toString("utf8"));
  const payment = event?.payload?.payment?.entity;
  if (!["payment.captured", "order.paid"].includes(event?.event) || !payment?.order_id) return { status: 200 };
  const order = await razorpay("GET", `/orders/${encodeURIComponent(payment.order_id)}`);
  await activate({
    account_id: order.notes?.account_id,
    plan_price_id: order.notes?.plan_price_id,
    provider: "razorpay",
    payment_id: payment.id,
    amount_minor: Number(payment.amount),
    currency: payment.currency,
  });
  return { status: 200 };
}

export async function stripeWebhook(raw, header) {
  const secret = env("STRIPE_WEBHOOK_SECRET");
  const parts = Object.fromEntries(String(header || "").split(",").map((part) => part.split("=")));
  const fresh = Math.abs(Date.now() / 1000 - Number(parts.t)) < 300;
  if (!secret || !parts.t || !parts.v1 || !fresh || !sameText(hmac(secret, `${parts.t}.${raw.toString("utf8")}`), parts.v1)) {
    return { status: 400 };
  }
  const event = JSON.parse(raw.toString("utf8"));
  if (event?.type !== "checkout.session.completed") return { status: 200 };
  const paid = await paidStripe(event.data?.object?.id);
  await activate(paid);
  return { status: 200 };
}

export const paymentHandlers = {
  checkout_create: createCheckout,
  checkout_confirm: confirmCheckout,
};
