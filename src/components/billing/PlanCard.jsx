import { Check, Monitor, Smartphone, Users, Ban } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { PlanPriceBlock } from "@/components/billing/PlanPriceBlock";
import { planCta } from "@/domain/planCta";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const QUALITY_KEYS = {
  sd: "billing.quality_sd",
  hd: "billing.quality_hd",
  fhd: "billing.quality_fhd",
  uhd: "billing.quality_uhd",
};

/** One plan in the pricing grid. The price shown is the selected period. */
export function PlanCard({
  plan,
  price,
  currency,
  taxLabel,
  highlightLabel,
  isCurrent,
  isSubscriber = false,
  trialAvailable = true,
  canBuy = true,
  onChoose,
}) {
  const cta = planCta({
    isCurrent,
    isSubscriber,
    trialAvailable,
    trialDays: price.trial_days,
  });
  const showsTrial = trialAvailable && price.trial_days > 0;

  return (
    <article
      className={cn(
        "relative flex flex-col rounded-card border bg-surface p-6",
        highlightLabel ? "border-brand/60 shadow-[0_0_0_1px_rgba(242,169,0,0.25)]" : "border-line",
      )}
    >
      {highlightLabel ? (
        <span className="absolute -top-3 start-6 rounded-full bg-brand px-3 py-1 text-[12px] font-semibold text-brand-on">
          {highlightLabel}
        </span>
      ) : null}

      <h2 className="font-display text-[22px] font-semibold text-ink">{plan.name}</h2>
      <p className="mt-1 min-h-[40px] text-sm text-ink-muted">{plan.description}</p>

      <div className="mt-4">
        <PlanPriceBlock
          plan={plan}
          price={{ ...price, currency: price.currency || currency }}
          taxLabel={taxLabel}
        />
      </div>
      {showsTrial ? (
        <p className="mt-1 text-sm font-medium text-brand">
          {t("billing.trial_days", { count: price.trial_days })}
        </p>
      ) : (
        <p className="mt-1 min-h-[20px] text-sm text-transparent">–</p>
      )}

      <ul className="mt-5 space-y-2.5 text-sm text-ink-muted">
        {plan.has_ads === false ? (
          <li className="flex items-center gap-2 font-medium text-ink">
            <Ban className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
            {t("billing.no_ads")}
          </li>
        ) : null}
        <li className="flex items-center gap-2">
          <Check className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          {t(QUALITY_KEYS[plan.max_quality] ?? "billing.quality_hd")} {t("billing.video_quality").toLowerCase()}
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

      <div className="mt-6">
        <Button
          className="w-full"
          variant={isCurrent ? "secondary" : "primary"}
          disabled={cta.disabled || !canBuy}
          onClick={onChoose}
        >
          {cta.label}
        </Button>
      </div>
    </article>
  );
}

export default PlanCard;