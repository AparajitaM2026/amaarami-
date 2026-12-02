import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import {
  authzFailure,
  createAuthzRepository,
  requirePermission,
} from "../../shared/authz.ts";
import { createBillingRepository } from "../../shared/billing.ts";

/**
 * billing_seedDefaults — the three plans, their prices per market, the tax
 * rules and the billing settings. Idempotent: it only fills gaps and never
 * overwrites an amount an admin has changed. Every amount is a PLACEHOLDER.
 *
 * Contract: POST /api/v1/admin/billing/seed → { created: { … } }
 * Permission: settings.create
 */

// ===== LOGIC (portable) =====
export const PLAN_SEEDS = [
  {
    code: "basic",
    name: "Basic",
    description: "One screen, HD quality, five profiles.",
    tier_rank: 1,
    max_profiles: 5,
    max_streams: 1,
    max_devices: 3,
    max_quality: "hd",
    downloads_allowed: false,
    sort_order: 1,
  },
  {
    code: "standard",
    name: "Standard",
    description: "Two screens at once, Full HD quality, five profiles.",
    tier_rank: 2,
    max_profiles: 5,
    max_streams: 2,
    max_devices: 5,
    max_quality: "fhd",
    downloads_allowed: false,
    sort_order: 2,
  },
  {
    code: "premium",
    name: "Premium",
    description: "Four screens at once, 4K quality, ten devices.",
    tier_rank: 3,
    max_profiles: 5,
    max_streams: 4,
    max_devices: 10,
    max_quality: "uhd",
    downloads_allowed: false,
    sort_order: 3,
  },
];

/** market → plan code → [monthly, annual] in minor units. Placeholders. */
export const PRICE_SEEDS = {
  GLOBAL: { basic: [699, 6990], standard: [999, 9990], premium: [1499, 14990] },
  IN: { basic: [19900, 199000], standard: [49900, 499000], premium: [64900, 649000] },
  AE: { basic: [2900, 29000], standard: [3900, 39000], premium: [5600, 56000] },
};

export const TAX_SEEDS = [
  {
    legal_name: "OTT Solutions Private Limited",
    country: "IN",
    tax_name: "GST",
    rate_bps: 1800,
  },
  {
    legal_name: "OTT Arabia FZ-LLC",
    country: "AE",
    tax_name: "VAT",
    rate_bps: 500,
  },
  {
    legal_name: "OTT Arabia FZ-LLC",
    country: "",
    tax_name: "Tax – to be confirmed",
    rate_bps: 0,
  },
];

export const BILLING_SETTING_SEEDS = [
  {
    key: "billing.trial_requires_payment_method",
    value: "true",
    value_type: "boolean",
    description: "A trial needs a saved payment method before it starts.",
  },
  {
    key: "billing.one_trial_per_account",
    value: "true",
    value_type: "boolean",
    description: "An account may start a free trial once.",
  },
  {
    key: "billing.retry_schedule_days",
    value: "[1,3,5]",
    value_type: "json",
    description: "Days after a failed charge to retry it.",
  },
  {
    key: "billing.grace_days",
    value: "7",
    value_type: "number",
    description: "Days of access after the last failed retry.",
  },
  {
    key: "dev.payment_simulator_renewal_outcome",
    value: "success",
    value_type: "string",
    description: "Development only: how the simulator answers a renewal (success / fail).",
  },
];

export async function seedBilling(repo) {
  const created = { plans: 0, prices: 0, tax_rules: 0, settings: 0 };

  const planByCode = new Map();
  for (const seed of PLAN_SEEDS) {
    let plan = await repo.findPlanByCode(seed.code);
    if (!plan) {
      plan = await repo.createPlan({ ...seed, is_active: true });
      created.plans += 1;
    }
    planByCode.set(seed.code, plan);
  }

  const markets = await repo.listMarkets();
  for (const market of markets) {
    const byCode = PRICE_SEEDS[String(market.code).toUpperCase()];
    if (!byCode) continue;
    for (const [code, amounts] of Object.entries(byCode)) {
      const plan = planByCode.get(code);
      if (!plan) continue;
      const rows = [
        { period: "monthly", amount_minor: amounts[0], trial_days: 7 },
        { period: "annual", amount_minor: amounts[1], trial_days: 0 },
      ];
      for (const row of rows) {
        const existing = await repo.findPrice(plan.id, market.code, row.period);
        if (existing) continue;
        await repo.createPrice({
          plan_id: plan.id,
          market_code: market.code,
          billing_entity_id: market.billing_entity_id ?? "",
          currency: market.currency,
          period: row.period,
          amount_minor: row.amount_minor,
          is_tax_inclusive: true,
          trial_days: row.trial_days,
          provider_price_ref: `price_${code}_${String(market.code).toLowerCase()}_${row.period}`,
          is_active: true,
        });
        created.prices += 1;
      }
    }
  }

  const billings = await repo.listBillingEntities();
  for (const seed of TAX_SEEDS) {
    const billing = billings.find((row) => row.legal_name === seed.legal_name);
    if (!billing) continue;
    const rules = await repo.listTaxRulesByEntity(billing.id);
    if (rules.some((rule) => String(rule.country ?? "") === seed.country)) continue;
    await repo.createTaxRule({
      billing_entity_id: billing.id,
      country: seed.country,
      tax_name: seed.tax_name,
      rate_bps: seed.rate_bps,
      applies_from: "",
      applies_to: "",
    });
    created.tax_rules += 1;
  }

  for (const setting of BILLING_SETTING_SEEDS) {
    if (await repo.getSetting(setting.key)) continue;
    await repo.createSetting({ ...setting, is_public: false });
    created.settings += 1;
  }

  return created;
}

// ===== REPOSITORY (Base44) =====
function createRepository(base44) {
  const repo = createBillingRepository(base44);
  const settings = base44.asServiceRole.entities.SystemSetting;
  return {
    ...repo,
    createSetting: (data) => settings.create(data),
  };
}

// ===== HANDLER (Base44) =====
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    try {
      await requirePermission(createAuthzRepository(base44), user, "settings", "create");
    } catch (error) {
      const failure = authzFailure(error);
      if (failure) return Response.json(failure.body, { status: failure.status });
      throw error;
    }
    const data = await seedBilling(createRepository(base44));
    return Response.json({ ok: true, data });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: { code: "server", message: error?.message ?? "Could not seed billing." },
      },
      { status: 500 },
    );
  }
});