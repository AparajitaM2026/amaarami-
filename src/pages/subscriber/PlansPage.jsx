import { useState } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Check, CreditCard, Tv } from "lucide-react";
import { PlanCard } from "@/components/billing/PlanCard";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { usePlans } from "@/hooks/useBilling";
import { useAccess } from "@/hooks/useAccess";
import { useMyAccount } from "@/hooks/useMyAccount";
import { useAuth } from "@/lib/AuthContext";
import { PLAN_PERIOD } from "@/domain/enums";
import { formatLocal } from "@/domain/dates";
import { formatPrice } from "@/domain/money";
import { includedTaxLabel } from "@/domain/tax";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

function priceFor(plan, period) {
  return (
    (plan?.prices ?? []).find((row) => row.period === period && row.is_active !== false) ?? null
  );
}

/** Everyone can watch for free with ads; this card says so next to the paid plans. */
function FreePlanCard({ currency, isAuthenticated }) {
  return (
    <article className="flex flex-col rounded-card border border-line bg-surface p-6">
      <h2 className="font-display text-[22px] font-semibold text-ink">{t("billing.free_plan.name")}</h2>
      <p className="mt-1 min-h-[40px] text-sm text-ink-muted">{t("billing.free_plan.description")}</p>
      <div className="mt-4 flex items-end gap-2">
        <span className="font-display text-d3 font-semibold text-ink">{formatPrice(0, currency)}</span>
        <span className="pb-1 text-sm text-ink-muted">{t("billing.free_plan.forever")}</span>
      </div>
      <p className="mt-1 min-h-[20px] text-sm text-transparent">–</p>
      <ul className="mt-5 space-y-2.5 text-sm text-ink-muted">
        <li className="flex items-center gap-2">
          <Check className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          {t("billing.free_plan.all_titles")}
        </li>
        <li className="flex items-center gap-2">
          <Tv className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          {t("billing.free_plan.with_ads")}
        </li>
      </ul>
      <div className="mt-6">
        <Link
          to={isAuthenticated ? "/" : "/signup"}
          className="inline-flex h-11 w-full items-center justify-center rounded-field border border-line bg-surface-elevated px-5 text-sm font-medium text-ink"
        >
          {isAuthenticated ? t("billing.free_plan.watch") : t("billing.free_plan.sign_up")}
        </Link>
      </div>
    </article>
  );
}

/** /plans: the free plan and the ad-free plans on sale in the caller's market. */
export function PlansPage() {
  const { isAuthenticated } = useAuth();
  const access = useAccess();
  const account = useMyAccount({ enabled: Boolean(isAuthenticated) });
  const navigate = useNavigate();
  const plans = usePlans();
  const { reason } = useSearch({ strict: false });
  const [chosenPeriod, setChosenPeriod] = useState("");

  const data = plans.data;
  const list = (data?.plans ?? []).filter((plan) => plan.is_active !== false);
  const availablePeriods = PLAN_PERIOD.filter((period) => list.some((plan) => priceFor(plan, period)));
  const period = availablePeriods.includes(chosenPeriod) ? chosenPeriod : availablePeriods[0] ?? "monthly";
  const currency = data?.currency ?? list[0]?.prices?.[0]?.currency ?? "INR";
  const marketCode = data?.market_code ?? "";
  const canPay = Boolean(data?.payments?.enabled);
  const adFreeUntil = account.data?.ad_free_until ?? null;

  // Prices are tax-inclusive: the label names the tax inside the price.
  const taxLabel = includedTaxLabel(data?.tax_note);

  const choose = (price) => {
    if (!price || !canPay) return;
    if (!isAuthenticated) {
      navigate({ to: "/signup", search: { returnTo: `/checkout/${price.id}` } });
      return;
    }
    navigate({ to: "/checkout/$planPriceId", params: { planPriceId: price.id } });
  };

  const noPricesMessage =
    marketCode && marketCode !== "GLOBAL"
      ? t("billing.market_prices_missing_staff", { market: marketCode })
      : t("billing.market_prices_missing");

  return (
    <div className="page-x page-top mx-auto w-full max-w-content pb-20">
      {reason === "subscription_required" ? (
        <p
          role="status"
          className="mx-auto mb-6 max-w-2xl rounded-field border border-brand/40 bg-brand/10 px-4 py-3 text-center text-sm text-brand"
        >
          {t("billing.errors.subscription_required")}
        </p>
      ) : null}

      <div className="mx-auto max-w-2xl text-center">
        <h1 className="font-display text-[28px] font-semibold text-ink sm:text-d3">{t("pages.plans.title")}</h1>
        <p className="mt-2 text-sm text-ink-muted sm:text-base">{t("pages.plans.subtitle")}</p>
      </div>

      {adFreeUntil ? (
        <p
          role="status"
          className="mx-auto mt-6 max-w-2xl rounded-field border border-success/40 bg-success/10 px-4 py-3 text-center text-sm text-success"
        >
          {t("billing.ad_free_until", { date: formatLocal(adFreeUntil, { dateStyle: "long", timeStyle: null }) })}
        </p>
      ) : null}

      {!plans.isPending && !plans.isError && !canPay && list.length ? (
        <p
          role="status"
          className="mx-auto mt-6 max-w-2xl rounded-field border border-warning/40 bg-warning/10 px-4 py-3 text-center text-sm text-warning"
        >
          {t("billing.payments_soon")}
        </p>
      ) : null}

      {!plans.isPending && !plans.isError && availablePeriods.length > 1 ? (
        <div className="mt-7 flex justify-center">
          <div
            role="group"
            aria-label={t("billing.period_label") || "Billing period"}
            className="inline-flex items-center rounded-field border border-line bg-surface p-1"
          >
            {availablePeriods.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={period === value}
                onClick={() => setChosenPeriod(value)}
                className={cn(
                  "inline-flex h-9 items-center rounded-[6px] px-4 text-sm transition-colors duration-150",
                  period === value ? "bg-surface-elevated font-medium text-ink" : "text-ink-muted hover:text-ink",
                )}
              >
                {t(`billing.period.${value}`)}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-8">
        {plans.isPending ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-[430px] w-full rounded-card" />
            ))}
          </div>
        ) : plans.isError ? (
          <ErrorState message={plans.error?.message} onRetry={plans.refetch} />
        ) : (
          <>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
              <FreePlanCard currency={currency} isAuthenticated={isAuthenticated} />
              {list.map((plan) => {
                const price = priceFor(plan, period);
                if (!price) return null;
                return (
                  <PlanCard
                    key={plan.id}
                    plan={plan}
                    price={price}
                    currency={price.currency || currency}
                    highlightLabel={plan.highlight_label}
                    isCurrent={false}
                    trialAvailable={false}
                    taxLabel={taxLabel}
                    canBuy={canPay}
                    onChoose={() => choose(price)}
                  />
                );
              })}
            </div>
            {list.length === 0 ? (
              access.isStaff ? (
                <p
                  role="status"
                  className="mx-auto mt-6 max-w-2xl rounded-field border border-warning/40 bg-warning/10 px-4 py-3 text-center text-sm text-warning"
                >
                  {noPricesMessage}
                </p>
              ) : (
                <EmptyState icon={CreditCard} title={t("billing.market_prices_missing")} />
              )
            ) : null}
          </>
        )}

        <p className="mx-auto mt-6 max-w-2xl text-center text-sm text-ink-muted">{t("billing.one_time_note")}</p>
        {!isAuthenticated ? (
          <p className="mt-2 text-center text-sm text-ink-muted">{t("billing.signed_out_note")}</p>
        ) : null}
      </div>
    </div>
  );
}

export default PlansPage;
