import { useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/DsFields";
import { KpiCard } from "@/components/ui/KpiCard";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { ErrorState } from "@/components/ui/States";
import { TrendChart, RankedBars, ChartCard } from "@/components/admin/insights/Charts";
import { AlertsPanel } from "@/components/admin/insights/AlertsPanel";
import { TopShortsCard } from "@/components/admin/shorts/TopShortsCard";
import { useAdminDashboard } from "@/hooks/useAdminAnalytics";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const RANGES = [7, 30, 90];

/** /admin — who is watching what, and what needs attention. */
export function AdminDashboardPage() {
  const [days, setDays] = useState(30);
  const query = useAdminDashboard({ days });
  const data = query.data;
  const inRange = t("dashboard.last_days", { count: days });
  const bars = (rows) => rows.map((row) => ({ label: row.name, value: row.plays }));

  return (
    <div>
      <PageHeader
        title={t("dashboard.title")}
        subtitle={t("dashboard.subtitle")}
        actions={
          <div className="w-40">
            <Select
              ariaLabel={t("dashboard.range")}
              value={String(days)}
              onValueChange={(value) => setDays(Number(value))}
              options={RANGES.map((count) => ({ value: String(count), label: t("dashboard.last_days", { count }) }))}
            />
          </div>
        }
      />

      {query.isPending ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-28 w-full rounded-card" />
          ))}
        </div>
      ) : query.isError ? (
        <div className="mt-6">
          <ErrorState message={query.error?.message} onRetry={query.refetch} />
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label={t("dashboard.kpi.watching_now")} value={data.kpis.watching_now} />
            <KpiCard label={t("dashboard.kpi.plays_today")} value={data.kpis.plays_today} />
            <KpiCard label={`${t("dashboard.kpi.plays")} · ${inRange}`} value={data.kpis.plays} />
            <KpiCard label={`${t("dashboard.kpi.watch_hours")} · ${inRange}`} value={`${data.kpis.watch_hours} h`} />
            <KpiCard label={t("dashboard.kpi.registered")} value={data.kpis.registered} />
            <KpiCard label={`${t("dashboard.kpi.new_viewers")} · ${inRange}`} value={data.kpis.new_viewers} />
            <KpiCard label={t("dashboard.kpi.published_titles")} value={data.kpis.published_titles} />
            <KpiCard label={t("dashboard.kpi.live_channels")} value={data.kpis.live_channels} />
          </div>
          <p className="mt-3 text-[12px] text-ink-subtle">
            {data.counting_since
              ? t("dashboard.counting_since", {
                  date: formatLocal(data.counting_since, { dateStyle: "medium", timeStyle: null }),
                })
              : t("dashboard.counting_soon")}
          </p>

          <div className="mt-6">
            <AlertsPanel alerts={data.alerts} />
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <ChartCard title={t("dashboard.chart.plays")} subtitle={t("dashboard.chart.plays_sub")}>
              <TrendChart data={data.series.plays} />
            </ChartCard>
            <ChartCard title={t("dashboard.chart.new_viewers")} subtitle={t("dashboard.chart.new_viewers_sub")}>
              <TrendChart data={data.series.new_viewers} />
            </ChartCard>
            <ChartCard title={t("dashboard.chart.top_titles")} subtitle={inRange} height={320}>
              <RankedBars integer unit={t("dashboard.chart.plays_unit")} data={bars(data.top_titles)} />
            </ChartCard>
            <ChartCard title={t("dashboard.chart.top_channels")} subtitle={inRange} height={320}>
              <RankedBars integer unit={t("dashboard.chart.plays_unit")} data={bars(data.top_channels)} />
            </ChartCard>
            <TopShortsCard />
          </div>
        </>
      )}
    </div>
  );
}

export default AdminDashboardPage;
