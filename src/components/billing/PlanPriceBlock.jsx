import { PLAN_PERIOD_MONTHS } from "@/domain/enums";
import { formatPrice } from "@/domain/money";
import {
  findMonthlyPrice,
  monthlyEquivalentMinor,
  savingPercent,
} from "@/domain/pricing";
import { t } from "@/i18n";

/**
 * The price line of a plan card. Prices are tax-INCLUSIVE, so the included tax
 * is a suffix on the price — never an amount added to it.
 *
 * monthly : "₹149 per month · GST included"
 * 6 / 12  : total, then "₹83.25/month · Save 22 %"
 */
export function PlanPriceBlock({ plan, price, taxLabel, align = "start" }) {
  const months = PLAN_PERIOD_MONTHS[price.period] ?? 1;
  const currency = price.currency;
  const monthlyEquivalent = monthlyEquivalentMinor(price.amount_minor, price.period);
  const save = savingPercent(price, findMonthlyPrice(plan.prices));

  return (
    <div className={align === "end" ? "text-end" : undefined}>
      <div className="flex flex-wrap items-end gap-x-2 gap-y-1">
        <span className="font-display text-d3 font-semibold text-ink">
          {formatPrice(price.amount_minor, currency)}
        </span>
        {months === 1 ? (
          <span className="pb-1 text-sm text-ink-muted">
            {t("billing.per_month")} · {taxLabel}
          </span>
        ) : null}
      </div>

      {months > 1 ? (
        <p className="mt-1 text-sm text-ink-muted">
          {t("billing.monthly_equivalent", {
            amount: formatPrice(monthlyEquivalent, currency),
          })}
          {save > 0 ? ` · ${t("billing.save_percent", { percent: save })}` : ""}
          {` · ${taxLabel}`}
        </p>
      ) : null}
    </div>
  );
}

export default PlanPriceBlock;