import { prisma } from "../lib/prisma.js";
import { adminStore } from "../lib/adminStore.js";
import { isAuthorizedSuperAdmin } from "../lib/auth.js";
import { authorizeFunction } from "../lib/functionAccess.js";
import { handleAdminFeatureInvoke } from "./admin_features.routes.js";
import { adFreeUntil } from "../lib/membership.js";
import { runHandler } from "../lib/handlers.js";
import { accountHandlers, recordSignupConsents } from "./accounts.admin.js";
import { membershipHandlers } from "./membership.admin.js";
import { catalogueHandlers, publishedShortLinks } from "./catalogue.admin.js";
import { supportHandlers } from "./support.functions.js";
import { creditNames, titleCredits } from "../lib/credits.js";
import { metaOf } from "../lib/storeMeta.js";
import { titleFilter } from "../lib/maturity.js";
import { rankViews, viewDays } from "../lib/viewStats.js";
import { homeFeed } from "../lib/homeFeed.js";
import { pickLoc } from "../lib/localize.js";
import { TITLE_MEDIA_EXTRAS } from "../lib/titleData.js";
import { handleViewerFunction, likedShorts, startLiveSession } from "./viewer.functions.js";

const ALL_MODULES = [
  "dashboard",
  "titles",
  "series",
  "collections",
  "people",
  "genres_tags",
  "video_assets",
  "rights",
  "publishing",
  "live_channels",
  "shorts",
  "help_articles",
  "content_requests",
  "homepage_rows",
  "banners",
  "subscribers",
  "profiles_devices",
  "users",
  "support_tickets",
  "canned_replies",
  "data_requests",
  "plans",
  "subscriptions",
  "transactions",
  "invoices",
  "refunds",
  "coupons",
  "campaigns",
  "notifications",
  "templates",
  "analytics",
  "reports",
  "exports",
  "staff_roles",
  "translations",
  "settings",
  "feature_flags",
  "providers",
  "integration_events",
  "audit_log",
  "dev_mailbox",
];

const fullPermissions = {};
for (const mod of ALL_MODULES) {
  fullPermissions[mod] = [
    "view",
    "create",
    "edit",
    "delete",
    "publish",
    "export",
    "cancel",
    "refund",
    "reorder",
    "assign",
    "approve",
  ];
}

/** Functions with their own file, by name. */
const HANDLERS = { ...catalogueHandlers, ...accountHandlers, ...supportHandlers, ...membershipHandlers };

/** A profile as the app may see it: whether a PIN is set, never the PIN. */
const publicProfile = ({ pin_hash, ...profile }) => ({ ...profile, pin_set: Boolean(pin_hash) });

export async function bridgeRoutes(fastify, options) {
  async function handleFunctionInvoke(request, reply) {
    const { functionName } = request.params;
    const payload = request.body || {};

    // Only the name: payloads can hold PINs, emails and messages.
    console.log(`[Bridge Invoke] ${functionName}`);

    try {
      if (!(await authorizeFunction(functionName, payload, request, reply))) return reply;

      if (await handleViewerFunction(functionName, payload, request, reply)) return reply;
      if (await runHandler(HANDLERS, functionName, payload, request, reply)) return reply;

      const adminHandled = await handleAdminFeatureInvoke(functionName, payload, request, reply);
      if (adminHandled !== null) {
        return;
      }

      switch (functionName) {
        case "authz_getMyAccess": {
          const isSuperAdmin = await isAuthorizedSuperAdmin(request.user);
          return reply.send({
            ok: true,
            data: {
              is_staff: isSuperAdmin,
              is_super_admin: isSuperAdmin,
              roles: isSuperAdmin ? ["super_admin"] : [],
              permissions: isSuperAdmin ? fullPermissions : {},
            },
          });
        }

        case "featureFlags_listMine": {
          return reply.send({ ok: true, data: { flags: {} } });
        }

        case "account_getMine": {
          let user = null;
          if (request.user) {
            user = await prisma.user.findUnique({
              where: { id: request.user.id },
              include: { account: true },
            });
          }
          return reply.send({
            ok: true,
            data: {
              account: user?.account || null,
              billing_entity_name: "AmarAmi India",
              market: "IN",
              member_since: user?.created_at || new Date(),
              ad_free_until: await adFreeUntil(user?.account_id),
            },
          });
        }

        case "profiles_listMine": {
          let profiles = [];
          if (request.user) {
            const user = await prisma.user.findUnique({
              where: { id: request.user.id },
            });
            if (user?.account_id) {
              profiles = await prisma.profile.findMany({
                where: { account_id: user.account_id, is_archived: false },
                orderBy: { is_primary: "desc" },
              });
            }
          }
          return reply.send({
            ok: true,
            data: {
              items: profiles.map(publicProfile),
              total: profiles.length,
              page: 1,
              page_size: 50,
            },
          });
        }

        case "account_bootstrap": {
          let user = null;
          if (request.user) {
            user = await prisma.user.findUnique({
              where: { id: request.user.id },
              include: { account: { include: { profiles: true } } },
            });
          }
          if (user) recordSignupConsents(user.id, payload.consents);
          return reply.send({
            ok: true,
            data: {
              account: user?.account ? { ...user.account, profiles: undefined } : {},
              profiles: (user?.account?.profiles || []).map(publicProfile),
            },
          });
        }

        case "devices_registerCurrent": {
          return reply.send({
            ok: true,
            data: {
              id: `device_${Date.now()}`,
              status: "active",
            },
          });
        }

        case "system_health": {
          return reply.send({
            ok: true,
            data: {
              status: "healthy",
              server_time: new Date().toISOString(),
              environment: process.env.NODE_ENV === "production" ? "production" : "development",
            },
          });
        }

        case "settings_getPublic": {
          const isProd = process.env.NODE_ENV === "production";
          const settings = await prisma.systemSetting.findMany({ where: { is_public: true } });
          const map = {
            environment: isProd ? "production" : "development",
            "app.environment": isProd ? "production" : "development",
            brand_name: "Working Title",
            default_country: "IN",
          };
          for (const s of settings) map[s.key] = s.value;
          return reply.send({ ok: true, data: map });
        }

        case "markets_list": {
          return reply.send({
            ok: true,
            data: {
              items: [
                {
                  code: "IN",
                  name: "India",
                  currency: "INR",
                  is_active: true,
                  default_language: "en",
                },
                {
                  code: "US",
                  name: "United States",
                  currency: "USD",
                  is_active: true,
                  default_language: "en",
                },
              ],
              billing_entities: [
                { id: "be_in", name: "AmarAmi India Ltd.", country: "IN", currency: "INR" },
              ],
            },
          });
        }

        case "collections_list": {
          return reply.send({
            ok: true,
            data: {
              items: [],
              total: 0,
            },
          });
        }

        case "licensors_list":
        case "licenceWindows_list": {
          return reply.send({
            ok: true,
            data: {
              items: [],
              total: 0,
            },
          });
        }

        case "plans_list":
        case "plans_listForMe": {
          const reqCountry = String(payload.country || payload.market_code || request?.user?.country || "IN").toUpperCase();
          const markets = adminStore.get("markets") || [];
          const matchedMarket = markets.find((m) => m.is_active && (m.countries || []).includes(reqCountry)) ||
                                markets.find((m) => m.code === reqCountry) ||
                                (reqCountry === "GB" || reqCountry === "UK" ? markets.find((m) => m.code === "UK") : null) ||
                                (reqCountry !== "IN" ? markets.find((m) => m.code === "GLOBAL") : null) ||
                                markets.find((m) => m.is_default) ||
                                markets[0] ||
                                { code: "IN", currency: "INR" };

          const marketCode = matchedMarket.code || "IN";
          const currency = matchedMarket.currency || (marketCode === "UK" ? "GBP" : marketCode === "GLOBAL" ? "USD" : "INR");

          const taxRules = adminStore.get("tax_rules") || [];
          const matchedTax = taxRules.find((t) => t.country_code === reqCountry || t.market_code === marketCode) ||
                             taxRules[0] ||
                             { name: "GST", rate_percent: 18 };

          const plans = await prisma.plan.findMany({
            include: { prices: true },
            orderBy: { created_at: "asc" },
          });

          return reply.send({
            ok: true,
            data: {
              market_code: marketCode,
              currency,
              tax_note: {
                tax_name: matchedTax.name || "GST",
                rate_bps: Math.round(Number(matchedTax.rate_percent || 18) * 100),
                is_placeholder: false,
              },
              plans: plans.map((p, idx) => {
                const marketPrices = (p.prices || []).filter((pr) => pr.market_code === marketCode);
                const activePrices = marketPrices.length > 0 ? marketPrices : (p.prices || []);

                return {
                  id: p.id,
                  name: p.name,
                  code: p.slug,
                  sort_order: idx + 1,
                  badge_label: p.slug === "standard" ? "Most Popular" : null,
                  highlight_label: p.slug === "standard" ? "Most Popular" : null,
                  tier: p.slug,
                  tier_rank: idx + 1,
                  max_profiles: p.max_profiles,
                  max_streams: p.max_concurrent_streams,
                  max_devices: p.max_profiles,
                  max_resolution: p.max_resolution || "1080p",
                  max_quality: p.max_resolution || "1080p",
                  has_ads: p.has_ads,
                  is_active: p.is_active,
                  prices: activePrices.map((pr) => ({
                    id: pr.id,
                    plan_id: pr.plan_id,
                    market_code: pr.market_code || marketCode,
                    currency: pr.currency || currency,
                    period: pr.interval === "month" ? "monthly" : pr.interval === "year" ? "annual" : pr.interval,
                    amount_minor: Math.round(Number(pr.price_amount) * 100),
                    trial_days: pr.interval === "month" ? 7 : 0,
                    is_active: pr.is_active !== false,
                  })),
                };
              }),
              items: plans,
              markets: markets.map((m) => ({ code: m.code, name: m.name, currency: m.currency, is_active: m.is_active })),
              currencies: ["INR", "USD", "GBP"],
            },
          });
        }

        case "taxRules_list": {
          return reply.send({
            ok: true,
            data: {
              items: [
                { id: "tax_in", country_code: "IN", name: "Goods and Services Tax (GST)", rate_percent: 18.0, is_active: true },
              ],
              rules: [
                { id: "tax_in", country_code: "IN", name: "Goods and Services Tax (GST)", rate_percent: 18.0, is_active: true },
              ],
            },
          });
        }

        case "analytics_cohorts": {
          return reply.send({
            ok: true,
            data: {
              trial_conversion: {
                pct: 0,
                trials: 0,
                converted: 0,
              },
              cohorts: [],
              churn_reasons: [],
            },
          });
        }

        case "transactions_list": {
          const txs = await prisma.transaction.findMany({
            include: {
              account: { include: { users: true } },
              subscription: { include: { plan_price: { include: { plan: true } } } },
            },
            orderBy: { created_at: "desc" },
          });
          return reply.send({
            ok: true,
            data: {
              items: txs.map((t, idx) => {
                const amountMinor = Math.round(Number(t.amount?.toString() || 299) * 100);
                const owner = t.account?.users?.[0]?.email || "user@binodanplus.com";
                const invNo = t.provider_tx_id?.startsWith("OTS-")
                  ? t.provider_tx_id
                  : `OTS-2026-${String(idx + 1).padStart(6, "0")}`;
                return {
                  id: t.id,
                  subscription_id: t.subscription_id,
                  account_id: t.account_id,
                  account_email: owner,
                  market_code: t.account?.market_code || "IN",
                  txn_type: "charge",
                  amount_minor: amountMinor,
                  amount: amountMinor,
                  currency: t.currency || "INR",
                  status: t.status || "succeeded",
                  gateway: t.gateway || "stripe",
                  occurred_at: t.created_at,
                  created_at: t.created_at,
                  invoice_no: invNo,
                  is_simulated: false,
                };
              }),
              total: txs.length,
            },
          });
        }

        case "invoices_list": {
          const txs = await prisma.transaction.findMany({
            include: {
              account: { include: { users: true } },
              subscription: { include: { plan_price: { include: { plan: true } } } },
            },
            orderBy: { created_at: "desc" },
          });

          const items = txs.map((t, idx) => {
            const invNo = t.provider_tx_id?.startsWith("OTS-")
              ? t.provider_tx_id
              : `OTS-2026-${String(idx + 1).padStart(6, "0")}`;
            const amountMinor = Math.round(Number(t.amount) * 100);
            const taxMinor = Math.round((amountMinor * 1800) / 11800);
            const user = t.account?.users?.[0];
            return {
              id: t.id,
              invoice_no: invNo,
              customer_name: user?.name || user?.email || "Subscriber",
              customer_email: user?.email || "subscriber@ottsol.com",
              amount_minor: amountMinor,
              total_minor: amountMinor,
              subtotal_minor: amountMinor - taxMinor,
              tax_minor: taxMinor,
              currency: t.currency || "INR",
              status: "paid",
              issued_at: t.created_at.toISOString(),
              created_at: t.created_at.toISOString(),
              provider: t.provider,
            };
          });

          return reply.send({
            ok: true,
            data: {
              items,
              total: items.length,
              page: 1,
              page_size: 25,
            },
          });
        }

        case "coupons_list": {
          return reply.send({
            ok: true,
            data: {
              items: [
                {
                  id: "cpn_welcome20",
                  code: "WELCOME20",
                  coupon_type: "percent",
                  value: 20,
                  currency: null,
                  duration_cycles: 1,
                  max_redemptions: 1000,
                  per_account_limit: 1,
                  is_first_time_only: true,
                  is_active: true,
                  valid_from: "2026-01-01T00:00:00.000Z",
                  valid_to: "2027-12-31T23:59:59.000Z",
                  redemptions_count: 0,
                  created_at: "2026-01-01T00:00:00.000Z",
                },
              ],
              total: 1,
              page: 1,
              page_size: 25,
            },
          });
        }

        case "coupon_preview": {
          const { code, plan_price_id } = payload;
          const cleanCode = String(code || "").trim().toUpperCase();
          if (cleanCode === "WELCOME20") {
            let original = 14900;
            if (plan_price_id) {
              const price = await prisma.planPrice.findUnique({ where: { id: plan_price_id } });
              if (price) {
                original = Math.round(Number(price.price_amount) * 100);
              }
            }
            const discount = Math.round(original * 0.2);
            return reply.send({
              ok: true,
              data: {
                valid: true,
                code: "WELCOME20",
                coupon_type: "percent",
                value: 20,
                discount_minor: discount,
                reason_code: null,
                reason: null,
              },
            });
          }
          return reply.send({
            ok: true,
            data: {
              valid: false,
              code: cleanCode,
              reason_code: "invalid_code",
              reason: "This coupon is invalid or has expired",
            },
          });
        }

        case "checkout_create": {
          const { plan_price_id, coupon_code } = payload;
          const price = await prisma.planPrice.findUnique({
            where: { id: plan_price_id },
            include: { plan: true },
          });
          if (!price) {
            return reply.status(404).send({ ok: false, error: { message: "Price not found" } });
          }
          const checkoutId = `chk_${Date.now()}`;
          return reply.send({
            ok: true,
            data: {
              checkout_id: checkoutId,
              checkout_url: `/dev/pay/${checkoutId}?price=${price.id}${coupon_code ? `&coupon=${coupon_code}` : ""}`,
              plan_name: price.plan.name,
              period: price.interval === "month" ? "monthly" : price.interval === "year" ? "annual" : price.interval,
              amount_minor: Math.round(Number(price.price_amount) * 100),
              currency: price.currency,
              trial: false,
              trial_days: 0,
            },
          });
        }

        case "checkout_get": {
          const { checkout_id, plan_price_id } = payload;
          const price = await prisma.planPrice.findUnique({
            where: { id: plan_price_id },
            include: { plan: true },
          });
          if (!price) {
            return reply.status(404).send({ ok: false, error: { message: "Price not found" } });
          }
          let amountMinor = Math.round(Number(price.price_amount) * 100);
          return reply.send({
            ok: true,
            data: {
              checkout_id,
              plan_name: price.plan.name,
              amount_minor: amountMinor,
              currency: price.currency,
              trial: false,
              billing_company: {
                legal_name: price.currency === "INR" ? "OTT Solutions Private Limited" : "OTT Arabia FZ-LLC",
              },
              methods: [
                { method_type: "card", label_key: "billing.methods.card" },
                { method_type: "upi", label_key: "billing.methods.upi" },
                { method_type: "netbanking", label_key: "billing.methods.netbanking" },
              ],
            },
          });
        }

        case "payment_simulateOutcome": {
          const { checkout_id, plan_price_id, outcome, method_type, coupon_code } = payload;
          if (outcome === "succeed") {
            const price = await prisma.planPrice.findUnique({
              where: { id: plan_price_id },
              include: { plan: true },
            });
            if (price && request.user) {
              const user = await prisma.user.findUnique({ where: { id: request.user.id } });
              if (user?.account_id) {
                const now = new Date();
                const periodEnd = new Date(now);
                if (price.interval === "year") {
                  periodEnd.setFullYear(periodEnd.getFullYear() + 1);
                } else {
                  periodEnd.setMonth(periodEnd.getMonth() + 1);
                }

                await prisma.subscription.updateMany({
                  where: { account_id: user.account_id, status: "active" },
                  data: { status: "canceled" },
                });

                const sub = await prisma.subscription.create({
                  data: {
                    account_id: user.account_id,
                    plan_price_id: price.id,
                    status: "active",
                    current_period_start: now,
                    current_period_end: periodEnd,
                  },
                });

                let finalAmount = Number(price.price_amount);
                if (String(coupon_code || "").toUpperCase() === "WELCOME20") {
                  finalAmount = Math.round(finalAmount * 0.8 * 100) / 100;
                }

                await prisma.transaction.create({
                  data: {
                    account_id: user.account_id,
                    subscription_id: sub.id,
                    amount: finalAmount,
                    currency: price.currency,
                    status: "success",
                    provider: "simulator",
                    provider_tx_id: `tx_${Date.now()}`,
                  },
                });
              }
            }
          }

          return reply.send({
            ok: true,
            data: {
              outcome,
              checkout_id,
              processing_status: outcome === "succeed" ? "completed" : "failed",
            },
          });
        }

        case "subscription_getMine": {
          let user = null;
          if (request.user) {
            user = await prisma.user.findUnique({
              where: { id: request.user.id },
              include: {
                account: {
                  include: {
                    subscriptions: {
                      where: { status: { in: ["active", "trialing"] } },
                      include: { plan_price: { include: { plan: true } } },
                      orderBy: { created_at: "desc" },
                      take: 1,
                    },
                  },
                },
              },
            });
          }
          const sub = user?.account?.subscriptions?.[0] || null;
          if (!sub) {
            return reply.send({
              ok: true,
              data: {
                subscription: null,
                entitlement: { is_entitled: false },
                payment_method: null,
              },
            });
          }
          const plan = sub.plan_price?.plan;
          const price = sub.plan_price;
          return reply.send({
            ok: true,
            data: {
              subscription: {
                id: sub.id,
                status: sub.status,
                current_period_start: sub.current_period_start?.toISOString(),
                current_period_end: sub.current_period_end?.toISOString(),
                cancel_at_period_end: sub.cancel_at_period_end || false,
                plan: plan
                  ? {
                      id: plan.id,
                      name: plan.name,
                      code: plan.slug,
                      max_profiles: plan.max_profiles,
                      max_streams: plan.max_concurrent_streams,
                      max_quality: plan.max_resolution || "1080p",
                    }
                  : null,
                price: price
                  ? {
                      id: price.id,
                      period:
                        price.interval === "month"
                          ? "monthly"
                          : price.interval === "year"
                            ? "annual"
                            : price.interval,
                      amount_minor: Math.round(Number(price.price_amount) * 100),
                      currency: price.currency,
                    }
                  : null,
              },
              entitlement: {
                is_entitled: true,
                max_profiles: plan?.max_profiles || 5,
                max_streams: plan?.max_concurrent_streams || 2,
                max_quality: plan?.max_resolution || "1080p",
              },
              // No card details are stored yet; never show a made-up one.
              payment_method: null,
            },
          });
        }

        case "subscription_cancel": {
          if (request.user) {
            const user = await prisma.user.findUnique({ where: { id: request.user.id } });
            if (user?.account_id) {
              await prisma.subscription.updateMany({
                where: { account_id: user.account_id, status: "active" },
                data: { cancel_at_period_end: true },
              });
            }
          }
          return reply.send({ ok: true, data: { status: "canceled" } });
        }

        case "subscription_reactivate": {
          if (request.user) {
            const user = await prisma.user.findUnique({ where: { id: request.user.id } });
            if (user?.account_id) {
              await prisma.subscription.updateMany({
                where: { account_id: user.account_id, status: "active" },
                data: { cancel_at_period_end: false },
              });
            }
          }
          return reply.send({ ok: true, data: { status: "active" } });
        }

        case "billing_history": {
          let user = null;
          if (request.user) {
            user = await prisma.user.findUnique({ where: { id: request.user.id } });
          }
          const accountId = user?.account_id;
          const transactions = accountId
            ? await prisma.transaction.findMany({
                where: { account_id: accountId },
                include: { subscription: { include: { plan_price: { include: { plan: true } } } } },
                orderBy: { created_at: "desc" },
              })
            : [];

          const items = transactions.map((t, idx) => {
            const invNo = t.provider_tx_id?.startsWith("OTS-")
              ? t.provider_tx_id
              : `OTS-2026-${String(idx + 1).padStart(6, "0")}`;
            const amountMinor = Math.round(Number(t.amount) * 100);
            const taxMinor = Math.round((amountMinor * 1800) / 11800);
            return {
              id: t.id,
              amount_minor: amountMinor,
              currency: t.currency,
              status: t.status,
              created_at: t.created_at.toISOString(),
              provider: t.provider,
              invoice: {
                id: t.id,
                invoice_no: invNo,
                issued_at: t.created_at.toISOString(),
                total_minor: amountMinor,
                subtotal_minor: amountMinor - taxMinor,
                tax_minor: taxMinor,
                currency: t.currency,
                plan_name: t.subscription?.plan_price?.plan?.name || "Premium",
              },
            };
          });

          return reply.send({
            ok: true,
            data: {
              items,
              total: items.length,
              page: 1,
              page_size: 25,
            },
          });
        }

        case "invoice_get": {
          const { id } = payload;
          const tx = await prisma.transaction.findFirst({
            where: { OR: [{ id: String(id || "") }, { provider_tx_id: String(id || "") }] },
            include: {
              account: { include: { users: true } },
              subscription: { include: { plan_price: { include: { plan: true } } } },
            },
          });
          // An invoice is for its own account and for staff.
          const ownsInvoice = tx?.account?.users?.some((member) => member.id === request.user.id);
          if (!tx || (!ownsInvoice && !(await isAuthorizedSuperAdmin(request.user)))) {
            return reply.status(404).send({ ok: false, error: { code: "not_found", message: "Invoice not found." } });
          }

          const totalMinor = tx ? Math.round(Number(tx.amount) * 100) : 14900;
          const taxMinor = Math.round((totalMinor * 1800) / 11800);
          const subtotalMinor = totalMinor - taxMinor;
          const currency = tx?.currency || "INR";
          const invNo = tx?.provider_tx_id?.startsWith("OTS-") ? tx.provider_tx_id : "OTS-2026-000001";
          const user = tx?.account?.users?.[0];

          return reply.send({
            ok: true,
            data: {
              invoice: {
                id: tx?.id || id,
                invoice_no: invNo,
                issued_at: tx?.created_at?.toISOString() || new Date().toISOString(),
                customer_name: user?.name || user?.email || "",
                customer_email: user?.email || "",
                customer_country: tx?.account?.country || "IN",
                line_description: `${tx?.subscription?.plan_price?.plan?.name || "Premium"} Plan Subscription`,
                total_minor: totalMinor,
                subtotal_minor: subtotalMinor,
                tax_minor: taxMinor,
                currency,
                is_simulated: tx?.provider === "simulator",
                is_credit_note: false,
                tax_breakdown: {
                  rate_bps: 1800,
                  tax_name: "Goods and Services Tax (GST)",
                  discount_minor: 0,
                },
              },
              billing: {
                legal_name: currency === "INR" ? "OTT Solutions Private Limited" : "OTT Arabia FZ-LLC",
                address:
                  currency === "INR"
                    ? "12th Floor, Tower B, Cyber City, Gurugram, HR 122002, India"
                    : "Dubai Media City, Building 4, Office 302, Dubai, UAE",
                tax_id: currency === "INR" ? "07AAAAA0000A1Z5" : "AE1000000000003",
              },
              transaction: tx
                ? {
                    id: tx.id,
                    status: tx.status,
                    provider: tx.provider,
                    provider_tx_id: tx.provider_tx_id,
                  }
                : null,
            },
          });
        }

        case "billingEntities_list":
        case "billingCompanies_list": {
          return reply.send({
            ok: true,
            data: {
              items: [
                {
                  id: "be_in",
                  market_code: "IN",
                  country_code: "IN",
                  name: "OTT Solutions Private Limited",
                  legal_name: "OTT Solutions Private Limited",
                  tax_id: "07AAAAA0000A1Z5",
                  currency: "INR",
                  address: "12th Floor, Tower B, Cyber City, Gurugram, HR 122002, India",
                  tax_rate: 18.0,
                  is_default: false,
                },
                {
                  id: "be_ae",
                  market_code: "AE",
                  country_code: "AE",
                  name: "OTT Arabia FZ-LLC",
                  legal_name: "OTT Arabia FZ-LLC",
                  tax_id: "AE1000000000003",
                  currency: "AED",
                  address: "Dubai Media City, Building 4, Office 302, Dubai, UAE",
                  tax_rate: 5.0,
                  is_default: false,
                },
                {
                  id: "be_global",
                  market_code: "GLOBAL",
                  country_code: "GLOBAL",
                  name: "OTT Arabia FZ-LLC (Global)",
                  legal_name: "OTT Arabia FZ-LLC",
                  tax_id: "AE1000000000003",
                  currency: "USD",
                  address: "Dubai Media City, Building 4, Office 302, Dubai, UAE",
                  tax_rate: 0.0,
                  is_default: true,
                },
              ],
              total: 3,
            },
          });
        }

        case "refunds_list":
        case "campaigns_list": {
          return reply.send({
            ok: true,
            data: {
              items: [],
              total: 0,
              page: 1,
              page_size: 25,
            },
          });
        }

        case "roles_list": {
          return reply.send({
            ok: true,
            data: {
              items: [
                {
                  id: "role_super_admin",
                  name: "Super Admin",
                  slug: "super_admin",
                  description: "Full operational control of the platform",
                  is_system: true,
                  user_count: 1,
                },
                {
                  id: "role_content_manager",
                  name: "Content Manager",
                  slug: "content_manager",
                  description: "Catalogue management, metadata authoring and publishing",
                  is_system: true,
                  user_count: 0,
                },
                {
                  id: "role_content_reviewer",
                  name: "Content Reviewer",
                  slug: "content_reviewer",
                  description: "Editorial review and legal clearance approval for media",
                  is_system: true,
                  user_count: 0,
                },
                {
                  id: "role_finance_manager",
                  name: "Finance Manager",
                  slug: "finance_manager",
                  description: "Billing entities, revenue reporting, refunds and tax configurations",
                  is_system: true,
                  user_count: 0,
                },
                {
                  id: "role_support_agent",
                  name: "Support Agent",
                  slug: "support_agent",
                  description: "Customer support ticket management with masked subscriber emails",
                  is_system: true,
                  user_count: 0,
                },
                {
                  id: "role_analyst",
                  name: "Analyst",
                  slug: "analyst",
                  description: "Read-only access to cohorts, retention KPIs and streaming analytics",
                  is_system: true,
                  user_count: 0,
                },
              ],
              total: 6,
            },
          });
        }

        case "staff_list": {
          const staffUsers = await prisma.user.findMany({
            where: { role: "admin" },
            select: { id: true, email: true, created_at: true },
          });
          return reply.send({
            ok: true,
            data: {
              items: staffUsers.map((u) => ({
                id: u.id,
                email: u.email,
                role: "Super Admin",
                status: "active",
                last_sign_in: new Date().toISOString(),
              })),
              total: staffUsers.length,
            },
          });
        }

        case "featureFlags_list": {
          return reply.send({
            ok: true,
            data: {
              items: [],
              total: 0,
            },
          });
        }

        case "providers_list": {
          return reply.send({
            ok: true,
            data: {
              items: [
                { provider_key: "storage_r2", name: "Cloudflare R2 Bucket", status: "connected", is_configured: true },
                { provider_key: "db_neon", name: "Neon Serverless PostgreSQL", status: "connected", is_configured: true },
              ],
              total: 2,
            },
          });
        }

        case "reports_run": {
          return reply.send({
            ok: true,
            data: {
              report: payload.report || "daily_summary",
              rows: [],
            },
          });
        }

        case "analytics_buildDailySnapshot": {
          return reply.send({
            ok: true,
            data: {
              days_written: 0,
              snapshot_rows: 0,
            },
          });
        }

        case "catalog_getHome":
        case "discovery_homepage": {
          return reply.send({ ok: true, data: await homeFeed(payload) });
        }

        case "catalog_browse": {
          const { type = "movie", genre_id, sort = "popular" } = payload;
          const genres = await prisma.genre.findMany({
            where: {
              titles: {
                some: {
                  title: {
                    status: "published",
                    ...(type ? { type } : {}),
                  },
                },
              },
            },
            orderBy: { name: "asc" },
          });

          const orderBy =
            sort === "newest"
              ? [{ release_year: "desc" }, { created_at: "desc" }]
              : { created_at: "desc" };

          const [titles, videoAssets] = await Promise.all([
            prisma.title.findMany({
              where: {
                status: "published",
                ...(type ? { type } : {}),
                ...(genre_id ? { genres: { some: { genre_id } } } : {}),
              },
              include: { localizations: true, genres: { include: { genre: true } } },
              orderBy,
            }),
            prisma.videoAsset.findMany({ select: { id: true, playback_url: true } }),
          ]);
          const assetUrlMap = Object.fromEntries(videoAssets.map((a) => [a.id, a.playback_url]));

          const toItem = (t) => ({
            title_id: t.id,
            name: pickLoc(t.localizations, payload?.lang)?.title || t.original_title,
            slug: t.slug,
            year: t.release_year || 2025,
            maturity_code: t.maturity_rating_id || "U/A 7+",
            poster_url: t.poster_artwork_url || "",
            backdrop_url: t.hero_artwork_url || t.poster_artwork_url || "",
            trailer_url:
              assetUrlMap[t.trailer_asset_id] ||
              TITLE_MEDIA_EXTRAS[t.id]?.trailer_url ||
              "",
            is_locked: false,
            badges: { is_new: true },
            _genreIds: t.genres.map((g) => g.genre_id),
          });

          const allowed = await titleFilter(payload.profile_id);
          const items = titles.filter(allowed).map(toItem);
          if (sort === "a_z") {
            items.sort((a, b) => a.name.localeCompare(b.name));
          }

          const rows = !genre_id
            ? genres
                .map((g) => ({
                  id: g.id,
                  name: g.name,
                  items: items
                    .filter((it) => it._genreIds.includes(g.id))
                    .map(({ _genreIds, ...rest }) => rest),
                }))
                .filter((r) => r.items.length > 0)
            : [
                {
                  id: `row_${type}_${genre_id}`,
                  name: genres.find((g) => g.id === genre_id)?.name || "Results",
                  items: items.map(({ _genreIds, ...rest }) => rest),
                },
              ];

          const cleanItems = items.map(({ _genreIds, ...rest }) => rest);

          return reply.send({
            ok: true,
            data: {
              genres,
              rows,
              items: cleanItems,
              total: cleanItems.length,
              page: 1,
              page_size: cleanItems.length || 50,
            },
          });
        }

        case "catalog_newAndPopular": {
          const { tab = "new" } = payload;
          const now = new Date();
          const where =
            tab === "coming_soon"
              ? {
                  OR: [
                    { status: "scheduled" },
                    { status: "published", publish_at: { gt: now } },
                  ],
                }
              : {
                  status: "published",
                  OR: [{ publish_at: null }, { publish_at: { lte: now } }],
                };

          const [titles, videoAssets] = await Promise.all([
            prisma.title.findMany({
              where,
              include: { localizations: true, genres: { include: { genre: true } } },
              orderBy: { created_at: "desc" },
            }),
            prisma.videoAsset.findMany({ select: { id: true, playback_url: true } }),
          ]);
          const assetUrlMap = Object.fromEntries(videoAssets.map((a) => [a.id, a.playback_url]));

          const allowed = await titleFilter(payload.profile_id);
          const visible = titles.filter(allowed);
          if (tab === "top10") {
            // Most watched in the last two weeks; ties keep the newest first.
            const plays = new Map(rankViews(viewDays(14), "titles").map((row) => [row.id, row.plays]));
            visible.sort((a, b) => (plays.get(b.id) || 0) - (plays.get(a.id) || 0));
          }
          const items = visible.slice(0, tab === "top10" ? 10 : 20).map((t, idx) => ({
            title_id: t.id,
            name: pickLoc(t.localizations, payload?.lang)?.title || t.original_title,
            slug: t.slug,
            year: t.release_year || 2025,
            maturity_code: t.maturity_rating_id || "U/A 7+",
            poster_url: t.poster_artwork_url || "",
            backdrop_url: t.hero_artwork_url || t.poster_artwork_url || "",
            trailer_url:
              assetUrlMap[t.trailer_asset_id] ||
              TITLE_MEDIA_EXTRAS[t.id]?.trailer_url ||
              "",
            synopsis:
              pickLoc(t.localizations, payload?.lang)?.synopsis_short || "Watch on AmaarAmi.",
            is_locked: false,
            badges: tab === "top10" ? { rank: idx + 1 } : { is_new: true },
            release_date: t.publish_at ? t.publish_at.toISOString().split("T")[0] : "",
          }));

          return reply.send({
            ok: true,
            data: {
              tab,
              items,
              total: items.length,
              page: 1,
              page_size: items.length,
            },
          });
        }

        case "plan_upsert": {
          const {
            id,
            slug,
            name,
            description,
            max_profiles = 4,
            max_concurrent_streams = 2,
            has_ads = false,
            is_active = true,
          } = payload;
          let plan;
          if (id) {
            plan = await prisma.plan.update({
              where: { id },
              data: {
                ...(name ? { name } : {}),
                ...(slug ? { slug } : {}),
                ...(description !== undefined ? { description } : {}),
                ...(max_profiles !== undefined
                  ? { max_profiles: parseInt(max_profiles, 10) }
                  : {}),
                ...(max_concurrent_streams !== undefined
                  ? { max_concurrent_streams: parseInt(max_concurrent_streams, 10) }
                  : {}),
                ...(has_ads !== undefined ? { has_ads: Boolean(has_ads) } : {}),
                ...(is_active !== undefined ? { is_active: Boolean(is_active) } : {}),
              },
            });
          } else {
            plan = await prisma.plan.create({
              data: {
                slug: slug || name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
                name,
                description,
                max_profiles: parseInt(max_profiles, 10),
                max_concurrent_streams: parseInt(max_concurrent_streams, 10),
                has_ads: Boolean(has_ads),
                is_active: Boolean(is_active),
              },
            });
          }
          return reply.send({ ok: true, data: plan });
        }

        case "planPrice_upsert": {
          const {
            id,
            plan_id,
            period = "monthly",
            currency = "INR",
            amount_cents = 14900,
            is_active = true,
          } = payload;
          let price;
          if (id) {
            price = await prisma.planPrice.update({
              where: { id },
              data: {
                period,
                currency,
                amount_cents: parseInt(amount_cents, 10),
                is_active: Boolean(is_active),
              },
            });
          } else {
            price = await prisma.planPrice.create({
              data: {
                plan_id,
                period,
                currency,
                amount_cents: parseInt(amount_cents, 10),
                is_active: Boolean(is_active),
              },
            });
          }
          return reply.send({ ok: true, data: price });
        }

        case "planPrice_deactivate": {
          const { id } = payload;
          await prisma.planPrice.update({
            where: { id },
            data: { is_active: false },
          });
          return reply.send({ ok: true, data: { success: true } });
        }

        case "collection_upsert": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "collection_delete": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "collection_setItems": {
          return reply.send({ ok: true, data: { success: true } });
        }

        case "live_guide": {
          const channels = await prisma.liveChannel.findMany({
            where: { is_active: true },
            orderBy: { name: "asc" },
          });

          const order = (c) => metaOf("live_meta", c.id).sort_order || 0;
          channels.sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
          const formatted = channels.map((c) => ({
            id: c.id,
            name: c.name,
            slug: c.slug,
            logo: c.logo_url,
            category: metaOf("live_meta", c.id).category || "entertainment",
            access: "playable", // Live TV is free for everyone for now
            // Flussonic serves a short live snapshot clip next to the playlist; cards loop it.
            preview_url: /\/index\.m3u8$/.test(c.stream_url || "") ? c.stream_url.replace(/index\.m3u8$/, "preview.mp4") : null,
            now: null, // no programme guide (EPG) yet; the UI shows "Live programming"
            next: null,
          }));

          return reply.send({
            ok: true,
            data: {
              channels: formatted,
              categories: [...new Set(formatted.map((c) => c.category))],
            },
          });
        }

        case "catalog_getTitle": {
          const identifier = payload.slug || payload.id || payload.title_id || payload.video_ref || "";
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier);

          const title = await prisma.title.findFirst({
            where: isUuid ? { id: identifier } : { slug: identifier },
            include: {
              localizations: true,
              genres: { include: { genre: true } },
              seasons: {
                include: {
                  episodes: { orderBy: { episode_number: "asc" } },
                },
                orderBy: { season_number: "asc" },
              },
            },
          });

          const allowed = await titleFilter(payload.profile_id);
          if (
            !title ||
            !allowed(title) ||
            (title.status !== "published" && !(await isAuthorizedSuperAdmin(request.user)))
          ) {
            const message = title ? "not_published" : "not_found";
            return reply.status(404).send({ ok: false, error: { code: "not_found", message } });
          }

          const trailerAsset = title.trailer_asset_id
            ? await prisma.videoAsset.findUnique({ where: { id: title.trailer_asset_id } }).catch(() => null)
            : null;
          const storedArtLogo = (adminStore.data?.artworks || []).find(
            (a) => a.title_id === title.id && a.artwork_slot === "logo"
          )?.artwork_url;

          return reply.send({
            ok: true,
            data: {
              id: title.id,
              title_id: title.id,
              slug: title.slug,
              type: title.type,
              name: pickLoc(title.localizations, payload?.lang)?.title || title.original_title,
              original_title: title.original_title,
              year: title.release_year || 2026,
              release_year: title.release_year || 2026,
              runtime_min: title.runtime_min,
              season_count: title.seasons.length,
              maturity_code: title.maturity_rating_id || "U/A 13+",
              synopsis: pickLoc(title.localizations, payload?.lang)?.synopsis_long || pickLoc(title.localizations, payload?.lang)?.synopsis_short,
              synopsis_long: pickLoc(title.localizations, payload?.lang)?.synopsis_long || pickLoc(title.localizations, payload?.lang)?.synopsis_short,
              synopsis_short: pickLoc(title.localizations, payload?.lang)?.synopsis_short,
              backdrop_url: title.hero_artwork_url || title.poster_artwork_url || "",
              hero_url: title.hero_artwork_url || title.poster_artwork_url || "",
              poster_url: title.poster_artwork_url || "",
              genres: title.genres.map((g) => g.genre?.name || g.genre || "Drama"),
              is_original: true,
              is_locked: false,
              trailer_url: trailerAsset?.playback_url || TITLE_MEDIA_EXTRAS[title.id]?.trailer_url || "",
              subtitles: title.slug === "alo" ? [
                { id: "sub_en", language: "en", label: "English", src: "https://pub-5be23630ae6d4f1b9db11c9c21af9a97.r2.dev/titles/BN-MOV-0002/subtitles/BN-MOV-0002_SUB_en.srt" }
              ] : [],
              logo_url: TITLE_MEDIA_EXTRAS[title.id]?.logo_url || storedArtLogo || "",
              cast: titleCredits(title.id)
                .filter((row) => row.credit_role === "actor")
                .map((row) => ({ id: row.name, name: row.name, character: row.character_name })),
              directors: creditNames(title.id, "director"),
              producers: creditNames(title.id, "producer"),
              writers: creditNames(title.id, "writer"),
              similar_titles: await prisma.title.findMany({
                where: { status: "published", id: { not: title.id } },
                include: { localizations: true }
              }).then(simList => simList.filter(allowed).slice(0, 6).map(st => ({
                id: st.id,
                title_id: st.id,
                name: pickLoc(st.localizations, payload?.lang)?.title || st.original_title,
                slug: st.slug,
                year: st.release_year || 2025,
                poster_url: st.poster_artwork_url,
                maturity_code: st.maturity_rating_id || "U/A 7+",
              }))),
              seasons: title.seasons.map((s) => ({
                id: s.id,
                season_number: s.season_number,
                title: s.title,
                episodes: s.episodes.map((e) => ({
                  id: e.id,
                  episode_number: e.episode_number,
                  title: e.title,
                  synopsis: e.synopsis,
                  runtime_min: e.runtime_min || 45,
                  thumbnail_url: e.thumbnail_url || title.thumbnail_artwork_url || title.hero_artwork_url || "",
                  video_ref: `title_${title.id}_ep_${e.id}`,
                })),
              })),
              video_ref: `title_${title.id}`,
            },
          });
        }

        case "catalog_search": {
          const { q = "" } = payload;
          const query = String(q || "").trim().toLowerCase();
          const { type, genre_id, year_from, year_to } = payload;
          const found = await prisma.title.findMany({
            where: {
              status: "published",
              ...(type ? { type } : {}),
              ...(genre_id ? { genres: { some: { genre_id } } } : {}),
              ...(year_from || year_to
                ? {
                    release_year: {
                      ...(year_from ? { gte: Number(year_from) || 0 } : {}),
                      ...(year_to ? { lte: Number(year_to) || 9999 } : {}),
                    },
                  }
                : {}),
            },
            include: { localizations: true, genres: { include: { genre: true } } },
            orderBy: { created_at: "desc" },
          });
          const allTitles = found.filter(await titleFilter(payload.profile_id));

          let matched = allTitles;
          if (query.length > 0) {
            matched = allTitles.filter((t) => {
              const orig = (t.original_title || "").toLowerCase();
              const slug = (t.slug || "").toLowerCase();
              const bnTitle = (pickLoc(t.localizations, payload?.lang)?.title || "").toLowerCase();
              const syn = (pickLoc(t.localizations, payload?.lang)?.synopsis_short || "").toLowerCase();
              const castStr = titleCredits(t.id).map((row) => row.name.toLowerCase()).join(" ");
              const genresStr = t.genres.map((g) => (g.genre?.name || "").toLowerCase()).join(" ");

              return (
                orig.includes(query) ||
                slug.includes(query) ||
                bnTitle.includes(query) ||
                syn.includes(query) ||
                castStr.includes(query) ||
                genresStr.includes(query)
              );
            });
          }

          return reply.send({
            ok: true,
            data: {
              items: matched.map((t) => ({
                title_id: t.id,
                name: pickLoc(t.localizations, payload?.lang)?.title || t.original_title,
                slug: t.slug,
                year: t.release_year || 2025,
                poster_url: t.poster_artwork_url,
                backdrop_url: t.hero_artwork_url || t.poster_artwork_url,
                maturity_code: t.maturity_rating_id || "U/A 7+",
                genres: t.genres.map((g) => g.genre?.name || "Drama"),
              })),
              total: matched.length,
            },
          });
        }

        case "shorts_feed": {
          const pageSize = Math.min(Number(payload.page_size) || 30, 100);
          const cursor = payload.cursor;
          const search = (payload.search || payload.q || "").trim();
          const requestedId = (payload.short_id || "").trim();

          const where = { status: "published" };
          if (search) {
            where.title = { contains: search, mode: "insensitive" };
          }

          let pinnedShort = null;
          if (requestedId && !cursor) {
            pinnedShort = await prisma.short.findFirst({
              where: { id: requestedId, status: "published" },
            }).catch(() => null);
            if (pinnedShort) {
              where.id = { not: pinnedShort.id };
            }
          }

          const total = await prisma.short.count({ where: { status: "published", ...(search ? { title: { contains: search, mode: "insensitive" } } : {}) } }).catch(() => 0);

          const findArgs = {
            where,
            orderBy: { created_at: "desc" },
            take: (pinnedShort ? pageSize - 1 : pageSize) + 1,
          };

          if (cursor) {
            findArgs.cursor = { id: cursor };
            findArgs.skip = 1;
          }

          const rawShorts = await prisma.short.findMany(findArgs);
          const remainingLimit = pinnedShort ? pageSize - 1 : pageSize;
          const hasMore = rawShorts.length > remainingLimit;
          const restShorts = hasMore ? rawShorts.slice(0, remainingLimit) : rawShorts;
          const shorts = pinnedShort ? [pinnedShort, ...restShorts] : restShorts;
          const nextCursor = hasMore && restShorts.length > 0 ? restShorts[restShorts.length - 1].id : null;

          const liked = likedShorts(payload.profile_id);
          const links = await publishedShortLinks(shorts);
          const items = shorts.map((s) => ({
            id: s.id,
            title: s.title,
            description: s.description || "",
            playback_url: s.playback_url,
            stream_url: s.playback_url,
            thumbnail_url: s.thumbnail_url || "",
            poster_image: s.thumbnail_url || "",
            media: {
              url: s.playback_url,
              type: "video/mp4",
              duration_sec: s.duration_sec || 30,
            },
            duration_sec: s.duration_sec || 30,
            like_count: s.likes_count || 0,
            views_count: s.views_count || 0,
            liked_by_me: Boolean(liked[s.id]),
            in_my_list: false,
            short_type: "original",
            cta: links.has(s.id)
              ? { type: "title", slug: links.get(s.id).slug, target_id: links.get(s.id).id, label: "Watch now" }
              : { type: "none" },
          }));
          return reply.send({
            ok: true,
            data: {
              items,
              has_more: hasMore,
              next_cursor: nextCursor,
              total,
            },
          });
        }

        case "live_playbackStart": {
          const channel = await prisma.liveChannel.findUnique({ where: { slug: String(payload.slug || "") } });
          if (!channel?.is_active) {
            return reply.status(404).send({
              ok: false,
              error: { code: "not_found", message: "This channel is not available right now." },
            });
          }
          return reply.send({
            ok: true,
            data: {
              session_id: startLiveSession(channel, request.user),
              content_type: "live",
              channel: {
                id: channel.id,
                name: channel.name,
                slug: channel.slug,
                logo_url: channel.logo_url,
                description: metaOf("live_meta", channel.id).description || "",
                category: metaOf("live_meta", channel.id).category || "entertainment",
                access: "playable",
              },
              now: null,
              next: null,
              stream: { url: channel.stream_url, signed: false, backup_available: false },
              heartbeat_interval_sec: 30,
              session_timeout_sec: 120,
              player: "hls",
            },
          });
        }

        case "live_listChannels": {
          const channels = await prisma.liveChannel.findMany({
            where: { is_active: true },
            orderBy: { name: "asc" },
          });
          return reply.send({ ok: true, data: { items: channels } });
        }

        default:
          return reply.status(404).send({
            ok: false,
            error: { code: "not_found", message: "That function does not exist." },
          });
      }
    } catch (err) {
      console.error(`Error in function invoke [${functionName}]:`, err);
      return reply.status(500).send({
        ok: false,
        error: { code: "server", message: "Something went wrong. Please try again." },
      });
    }
  }

  fastify.post("/api/v1/functions/:functionName", handleFunctionInvoke);
  fastify.post("/api/apps/:appId/functions/:functionName", handleFunctionInvoke);
  // The client library reports each page view here; nothing is stored.
  fastify.post("/api/app-logs/:appId/log-user-in-app/:page", async (request, reply) => reply.send({ ok: true }));
  fastify.post("/api/apps/:appId/analytics/track/batch", async (request, reply) => {
    return reply.send({ ok: true });
  });
}
