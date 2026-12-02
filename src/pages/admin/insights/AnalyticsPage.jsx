import { useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/DsFields";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { ErrorState } from "@/components/ui/States";
import { KpiCard } from "@/components/ui/KpiCard";
import { useCohorts } from "@/hooks/useAdminAnalytics";
import { t } from "@/i18n";

/** /admin/insights/analytics — cohort retention, trial conversion, churn reasons. */
export function AnalyticsPage() {
  const [months, setMonths] = useState(6);
  const query = useCohorts(months);
  const data = query.data;

  return (
    <div>
      <PageHeader
        title={t("analyticsPage.title")}
        subtitle={t("analyticsPage.subtitle")}
        actions={
          <div className="w-40">
            <Select
              value={String(months)}
              onValueChange={(value) => setMonths(Number(value))}
              options={[3, 6, 9, 12].map((value) => ({
                value: String(value),
                label: t("analyticsPage.last_months", { count: value }),
              }))}
            />
          </div>
        }
      />

      {query.isPending ? (
        <Skeleton className="mt-6 h-72 w-full rounded-card" />
      ) : query.isError ? (
        <div className="mt-6">
          <ErrorState message={query.error?.message} onRetry={query.refetch} />
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <KpiCard
              label={t("analyticsPage.trial_conversion")}
              value={`${data.trial_conversion.pct}%`}
            />
            <KpiCard
              label={t("analyticsPage.trials")}
              value={data.trial_conversion.trials}
            />
            <KpiCard
              label={t("analyticsPage.converted")}
              value={data.trial_conversion.converted}
            />
          </div>

          <section className="mt-6 rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-[16px] font-semibold text-ink">
              {t("analyticsPage.cohort_title")}
            </h2>
            <p className="mt-0.5 text-[12px] text-ink-muted">{t("analyticsPage.cohort_body")}</p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
                    <th scope="col" className="py-2 text-start font-medium">
                      {t("analyticsPage.month")}
                    </th>
                    <th scope="col" className="py-2 text-start font-medium">
                      {t("analyticsPage.size")}
                    </th>
                    {(data.cohorts[0]?.cells ?? []).map((cell) => (
                      <th key={cell.offset} scope="col" className="py-2 text-end font-medium">
                        M{cell.offset}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.cohorts.map((row) => (
                    <tr key={row.month} className="border-b border-line/60 last:border-0">
                      <td className="py-2 text-ink">{row.month}</td>
                      <td className="py-2 text-ink-muted">{row.size}</td>
                      {row.cells.map((cell) => (
                        <td key={cell.offset} className="py-2 text-end text-ink">
                          {cell.pct}%
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-6 rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-[16px] font-semibold text-ink">
              {t("analyticsPage.churn_title")}
            </h2>
            {data.churn_reasons.length ? (
              <ul className="mt-3 divide-y divide-line/60">
                {data.churn_reasons.map((row) => (
                  <li key={row.reason} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="text-ink">{row.reason}</span>
                    <span className="text-ink-muted">{row.count}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-ink-muted">{t("analyticsPage.no_churn")}</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default AnalyticsPage;