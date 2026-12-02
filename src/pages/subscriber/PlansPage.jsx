import { useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { CreditCard } from "lucide-react";
import { PlanCard } from "@/components/billing/PlanCard";
import { SinglePlanCard } from "@/components/billing/SinglePlanCard";
import { ChangePlanDialog } from "@/components/billing/ChangePlanDialog";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { usePlans } from "@/hooks/useBilling";
import { useAccess } from "@/hooks/useAccess";
import { useAuth } from "@/lib/AuthContext";
import { PLAN_PERIOD } from "@/domain/enums";
import { includedTaxLabel } from "@/domain/tax";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

function priceFor(plan, period) {
  return (
    (plan?.prices ?? []).find((row) => row.period === period && row.is_active !== false) ?? null
  );
}

/** /plans — the plans on sale in the caller's market, with their periods. */
export function PlansPage() {
  const { isAuthenticated } = useAuth();
  const access = useAccess();
  const navigate = useNavigate();
  const plans = usePlans();
  const { reason } = useSearch({ strict: false });
  const [chosenPeriod, setChosenPeriod] = useState("");
  const [changeOpen, setChangeOpen] = useState(false);

  const data = plans.data;
  const list = data?.plans ?? [];
  const availablePeriods = PLAN_PERIOD.filter((period) =>
    list.some((plan) => priceFor(plan, period)),
  );
  const period = availablePeriods.includes(chosenPeriod)
    ? chosenPeriod
    : availablePeriods[0] ?? "monthly";
  const currency = data?.currency ?? list[0]?.prices?.[0]?.currency ?? "INR";
  const marketCode = data?.market_code ?? "";

  // Prices are tax-inclusive: the label names the tax inside the price.
  const taxLabel = includedTaxLabel(data?.tax_note);

  // A subscriber never checks out again: the cards switch the plan through the
  // proration flow. A trial already used is never offered a second time.
  const current = data?.current ?? null;
  const isSubscriber = Boolean(current?.subscription) && Boolean(current?.entitlement?.is_entitled);
  const trialAvailable = data?.trial_available !== false;

  const choose = (price) => {
    if (!price) return;
    if (isSubscriber) {
      setChangeOpen(true);
      return;
    }
    if (!isAuthenticated) {
      navigate({ to: "/signup", search: { returnTo: `/checkout/${price.id}` } });
      return;
    }
    navigate({ to: "/checkout/$planPriceId", params: { planPriceId: price.id } });
  };

  const isCurrent = (plan) =>
    Boolean(data?.current) &&
    data.current.plan?.id === plan.id &&
    data.current.entitlement?.is_entitled;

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
        <h1 className="font-display text-[28px] font-semibold text-ink sm:text-d3">
          {t("pages.plans.title")}
        </h1>
        <p className="mt-2 text-sm text-ink-muted sm:text-base">{t("pages.plans.subtitle")}</p>
      </div>

      {!plans.isPending && !plans.isError && list.length > 1 ? (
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
                  period === value
                    ? "bg-surface-elevated font-medium text-ink"
                    : "text-ink-muted hover:text-ink",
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
          <div className="grid gap-5 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-[430px] w-full rounded-card" />
            ))}
          </div>
        ) : plans.isError ? (
          <ErrorState message={plans.error?.message} onRetry={plans.refetch} />
        ) : list.length === 0 ? (
          access.isStaff ? (
            <p
              role="status"
              className="mx-auto max-w-2xl rounded-field border border-warning/40 bg-warning/10 px-4 py-3 text-center text-sm text-warning"
            >
              {noPricesMessage}
            </p>
          ) : (
            <EmptyState icon={CreditCard} title={t("billing.market_prices_missing")} />
          )
        ) : list.length === 1 ? (
          <SinglePlanCard
            plan={list[0]}
            prices={list[0].prices}
            currency={currency}
            taxLabel={taxLabel}
            isCurrent={isCurrent(list[0])}
            isSubscriber={isSubscriber}
            trialAvailable={trialAvailable}
            onChoose={choose}
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-3">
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
                  isCurrent={isCurrent(plan)}
                  isSubscriber={isSubscriber}
                  trialAvailable={trialAvailable}
                  taxLabel={taxLabel}
                  onChoose={() => choose(price)}
                />
              );
            })}
          </div>
        )}

        {!isAuthenticated ? (
          <p className="mt-6 text-center text-sm text-ink-muted">{t("billing.signed_out_note")}</p>
        ) : null}
      </div>

      <ChangePlanDialog
        open={changeOpen}
        onOpenChange={setChangeOpen}
        plans={list}
        currentPlanId={current?.plan?.id}
        period={current?.price?.period ?? period}
      />
    </div>
  );
}

export default PlansPage;