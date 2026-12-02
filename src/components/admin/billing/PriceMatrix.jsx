import { Fragment, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { Input, Select } from "@/components/ui/DsFields";
import { PLAN_PERIOD } from "@/domain/enums";
import { fromMinor, toMinor } from "@/domain/money";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

function keyOf(planId, period) {
  return `${planId}:${period}`;
}

/**
 * Plan × market × period price matrix. Prices are typed in major units
 * ("149" or "149.00") and stored as amount_minor. An empty price means the plan
 * is not on sale for that period in the selected market.
 */
export function PriceMatrix({ plans, markets, canEdit, onSave, onDeactivate, saving }) {
  const activeMarkets = useMemo(
    () => (markets ?? []).filter((row) => row.is_active !== false),
    [markets],
  );
  const [marketCode, setMarketCode] = useState(activeMarkets[0]?.code ?? "GLOBAL");
  const [shown, setShown] = useState([...PLAN_PERIOD]);
  const [drafts, setDrafts] = useState({});

  const market = useMemo(
    () => activeMarkets.find((row) => row.code === marketCode) ?? activeMarkets[0],
    [marketCode, activeMarkets],
  );

  useEffect(() => {
    if (activeMarkets.length && !activeMarkets.some((row) => row.code === marketCode)) {
      setMarketCode(activeMarkets[0].code);
    }
  }, [activeMarkets, marketCode]);

  useEffect(() => {
    const next = {};
    for (const plan of plans) {
      for (const period of PLAN_PERIOD) {
        const price = plan.prices.find(
          (row) => row.market_code === marketCode && row.period === period && row.is_active !== false,
        );
        next[keyOf(plan.id, period)] = {
          id: price?.id ?? "",
          amount: price ? fromMinor(price.amount_minor) : "",
          trial: price ? String(price.trial_days ?? 0) : "0",
        };
      }
    }
    setDrafts(next);
  }, [plans, marketCode]);

  const togglePeriod = (period) =>
    setShown((current) => {
      if (current.includes(period)) {
        return current.length === 1 ? current : current.filter((value) => value !== period);
      }
      return PLAN_PERIOD.filter((value) => current.includes(value) || value === period);
    });

  const change = (planId, period, field, value) =>
    setDrafts((current) => ({
      ...current,
      [keyOf(planId, period)]: { ...current[keyOf(planId, period)], [field]: value },
    }));

  const missingMarkets = (plan) =>
    activeMarkets.filter(
      (row) =>
        !plan.prices.some(
          (price) => price.market_code === row.code && price.is_active !== false,
        ),
    );

  const save = async (plan) => {
    for (const period of PLAN_PERIOD) {
      const draft = drafts[keyOf(plan.id, period)];
      if (!draft) continue;
      const raw = String(draft.amount ?? "").trim();
      if (!raw) {
        if (draft.id) await onDeactivate(draft.id);
        continue;
      }
      let amountMinor = 0;
      try {
        amountMinor = toMinor(raw);
      } catch {
        continue;
      }
      await onSave({
        id: draft.id || undefined,
        plan_id: plan.id,
        market_code: marketCode,
        period,
        amount_minor: amountMinor,
        trial_days: Number(draft.trial ?? 0),
        is_active: true,
      });
    }
  };

  const periods = PLAN_PERIOD.filter((period) => shown.includes(period));

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="w-56">
          <label className="text-[12px] uppercase tracking-[0.08em] text-ink-subtle" htmlFor="price-market">
            {t("monetisation.market")}
          </label>
          <Select
            id="price-market"
            className="mt-1"
            value={marketCode}
            onValueChange={setMarketCode}
            options={activeMarkets.map((row) => ({ value: row.code, label: `${row.name} · ${row.currency}` }))}
          />
        </div>

        <div>
          <p className="text-[12px] uppercase tracking-[0.08em] text-ink-subtle">
            {t("billing.periods_shown")}
          </p>
          <div className="mt-1 inline-flex flex-wrap items-center gap-1 rounded-field border border-line bg-surface p-1">
            {PLAN_PERIOD.map((period) => (
              <button
                key={period}
                type="button"
                aria-pressed={shown.includes(period)}
                onClick={() => togglePeriod(period)}
                className={cn(
                  "inline-flex h-8 items-center rounded-[6px] px-3 text-sm transition-colors duration-150",
                  shown.includes(period)
                    ? "bg-surface-elevated font-medium text-ink"
                    : "text-ink-muted hover:text-ink",
                )}
              >
                {t(`billing.period.${period}`)}
              </button>
            ))}
          </div>
        </div>

        <p className="text-sm text-ink-muted">{t("monetisation.tax_inclusive_note")}</p>
      </div>

      <p className="mt-3 text-[12px] text-ink-subtle">{t("billing.price_blank_note")}</p>

      <div className="mt-3 overflow-x-auto rounded-card border border-line">
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line bg-surface-elevated text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
              <th rowSpan={2} scope="col" className="px-4 py-2.5 text-start font-medium">
                {t("monetisation.name")}
              </th>
              {periods.map((period) => (
                <th
                  key={period}
                  scope="colgroup"
                  colSpan={2}
                  className="border-s border-line px-4 py-2.5 text-start font-medium"
                >
                  {t(`billing.period.${period}`)} ({market?.currency})
                </th>
              ))}
              <th rowSpan={2} scope="col" className="px-4 py-2.5 text-end font-medium">
                {t("common.save")}
              </th>
            </tr>
            <tr className="border-b border-line bg-surface-elevated text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
              {periods.map((period) => (
                <Fragment key={period}>
                  <th scope="col" className="border-s border-line px-4 py-2 text-start font-normal">
                    {t("monetisation.price")}
                  </th>
                  <th scope="col" className="px-3 py-2 text-start font-normal">
                    {t("monetisation.trial_days_column")}
                  </th>
                </Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            {plans.map((plan) => {
              const missing = missingMarkets(plan);
              return (
                <tr key={plan.id} className="border-b border-line/60 last:border-0">
                  <td className="px-4 py-3 align-top">
                    <p className="font-medium text-ink">{plan.name}</p>
                    {missing.length ? (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {missing.map((row) => (
                          <Badge key={row.code} variant="warning">
                            {t("billing.no_price_in_market", { market: row.code })}
                          </Badge>
                        ))}
                      </div>
                    ) : null}
                  </td>
                  {periods.map((period) => (
                    <PriceCells
                      key={period}
                      draft={drafts[keyOf(plan.id, period)]}
                      disabled={!canEdit}
                      onChange={(field, value) => change(plan.id, period, field, value)}
                    />
                  ))}
                  <td className="px-4 py-3 text-end align-top">
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={saving}
                      disabled={!canEdit}
                      onClick={() => save(plan)}
                    >
                      {t("common.save")}
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function PriceCells({ draft, disabled, onChange }) {
  return (
    <>
      <td className="border-s border-line px-4 py-3 align-top">
        <Input
          inputMode="decimal"
          placeholder={t("monetisation.price_placeholder")}
          value={draft?.amount ?? ""}
          disabled={disabled}
          onChange={(event) => onChange("amount", event.target.value)}
          className="h-9 w-28"
        />
      </td>
      <td className="px-3 py-3 align-top">
        <Input
          type="number"
          min={0}
          aria-label={t("monetisation.trial_days")}
          value={draft?.trial ?? "0"}
          disabled={disabled}
          onChange={(event) => onChange("trial", event.target.value)}
          className="h-9 w-16"
        />
      </td>
    </>
  );
}

export default PriceMatrix;