import { useState } from "react";
import { Check, Monitor, Smartphone, Users } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { PlanPriceBlock } from "@/components/billing/PlanPriceBlock";
import { planCta } from "@/domain/planCta";
import { PLAN_PERIOD } from "@/domain/enums";
import { formatPrice } from "@/domain/money";
import {
  findMonthlyPrice,
  monthlyEquivalentMinor,
  periodMonths,
  savingPercent,
} from "@/domain/pricing";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const QUALITY_KEYS = {
  sd: "billing.quality_sd",
  hd: "billing.quality_hd",
  fhd: "billing.quality_fhd",
  uhd: "billing.quality_uhd",
};

/**
 * The single-plan layout: one plan with its features and a row of duration
 * options (only the periods with a price). The chosen option drives the CTA.
 */
export function SinglePlanCard({
  plan,
  prices,
  currency,
  taxLabel,
  isCurrent,
  isSubscriber = false,
  trialAvailable = true,
  onChoose,
}) {
  const options = PLAN_PERIOD.map((period) =>
    (prices ?? []).find((price) => price.period === period && price.is_active !== false),
  ).filter(Boolean);
  const monthly = findMonthlyPrice(prices) ?? options[0];
  const [selectedId, setSelectedId] = useState(monthly?.id ?? "");
  const selected = options.find((price) => price.id === selectedId) ?? options[0];

  if (!selected) return null;

  const code = selected.currency || currency;
  const showsTrial = trialAvailable && selected.trial_days > 0;
  const cta = planCta({
    isCurrent,
    isSubscriber,
    trialAvailable,
    trialDays: selected.trial_days,
  });

  return (
    <article
      className={cn(
        "mx-auto max-w-3xl rounded-card border bg-surface p-6 sm:p-8",
        plan.highlight_label ? "border-brand/60" : "border-line",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          {plan.highlight_label ? (
            <span className="mb-2 inline-flex rounded-full bg-brand px-3 py-1 text-[12px] font-semibold text-brand-on">
              {plan.highlight_label}
            </span>
          ) : null}
          <h2 className="font-display text-[24px] font-semibold text-ink">{plan.name}</h2>
          <p className="mt-1 text-sm text-ink-muted">{plan.description}</p>
        </div>
        {showsTrial ? (
          <p className="rounded-full bg-brand/15 px-3 py-1 text-sm font-medium text-brand">
            {t("billing.trial_days", { count: selected.trial_days })}
          </p>
        ) : null}
      </div>

      <ul className="mt-5 grid gap-2.5 text-sm text-ink-muted sm:grid-cols-2">
        <li className="flex items-center gap-2">
          <Check className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          {t(QUALITY_KEYS[plan.max_quality] ?? "billing.quality_hd")}{" "}
          {t("billing.video_quality").toLowerCase()}
        </li>
        <li className="flex items-center gap-2">
          <Monitor className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          {t("billing.screens", { count: plan.max_streams })}
        </li>
        <li className="flex items-center gap-2">
          <Smartphone className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          {t("billing.devices", { count: plan.max_devices })}
        </li>
        <li className="flex items-center gap-2">
          <Users className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          {t("billing.profiles", { count: plan.max_profiles })}
        </li>
      </ul>

      <div className="mt-6 rounded-field border border-line bg-surface-elevated px-4 py-3">
        <PlanPriceBlock
          plan={plan}
          price={{ ...selected, currency: code }}
          taxLabel={taxLabel}
        />
      </div>

      <div className="mt-4 space-y-2" role="radiogroup" aria-label={t("billing.period")}>
        {options.map((option) => {
          const months = periodMonths(option.period);
          const optionSave = savingPercent(option, monthly);
          const isSelected = option.id === selected.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => setSelectedId(option.id)}
              className={cn(
                "flex w-full flex-wrap items-center justify-between gap-3 rounded-field border px-4 py-3 text-start transition-colors duration-150",
                isSelected
                  ? "border-brand bg-brand/10"
                  : "border-line bg-surface-elevated hover:border-white/25",
              )}
            >
              <span className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex h-4 w-4 items-center justify-center rounded-full border",
                    isSelected ? "border-brand bg-brand" : "border-line",
                  )}
                >
                  {isSelected ? <span className="h-1.5 w-1.5 rounded-full bg-brand-on" /> : null}
                </span>
                <span className="text-sm font-medium text-ink">
                  {t(`billing.period.${option.period}`)}
                </span>
                {optionSave > 0 ? (
                  <span className="rounded-full bg-success/15 px-2 py-0.5 text-[12px] font-semibold text-success">
                    {t("billing.save_percent", { percent: optionSave })}
                  </span>
                ) : null}
              </span>
              <span className="text-end">
                <span className="block text-sm font-semibold text-ink">
                  {formatPrice(option.amount_minor, option.currency || currency)}
                </span>
                {months > 1 ? (
                  <span className="block text-[12px] text-ink-muted">
                    {t("billing.monthly_equivalent", {
                      amount: formatPrice(
                        monthlyEquivalentMinor(option.amount_minor, option.period),
                        option.currency || currency,
                      ),
                    })}
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-6">
        <Button
          className="w-full"
          variant={isCurrent ? "secondary" : "primary"}
          disabled={cta.disabled}
          onClick={() => onChoose(selected)}
        >
          {cta.label}
        </Button>
      </div>
    </article>
  );
}

export default SinglePlanCard;