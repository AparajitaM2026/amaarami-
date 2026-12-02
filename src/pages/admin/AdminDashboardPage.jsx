import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { KpiCard } from "@/components/ui/KpiCard";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { ErrorState } from "@/components/ui/States";
import { TrendChart, GrowthBars, RankedBars, ChartCard } from "@/components/admin/insights/Charts";
import { AlertsPanel } from "@/components/admin/insights/AlertsPanel";
import { TopShortsCard } from "@/components/admin/shorts/TopShortsCard";import { InsightFilters } from "@/components/admin/insights/InsightFilters";
import { useAdminDashboard, useRebuildSnapshots } from "@/hooks/useAdminAnalytics";
import { useAdminMarkets } from "@/hooks/useAdminMarkets";
import { useAccess } from "@/hooks/useAccess";
import { useToast } from "@/components/ui/use-toast";
import { formatMoney } from "@/domain/money";
import { t } from "@/i18n";

/** Money is never added across currencies: one line per currency. */
function MoneyList({ rows }) {
  if (!rows?.length) return <span className="text-ink-muted">—</span>;
  return (
    <span className="space-y-0.5">
      {rows.map((row) => (
        <span key={row.currency} className="block">
          {formatMoney(row.value, row.currency)}
        </span>
      ))}
    </span>
  );
}

/** /admin — the dashboard: KPIs, charts, top titles and the alert panel. */
export function AdminDashboardPage() {
  const access = useAccess();
  const markets = useAdminMarkets();
  const { toast } = useToast();
  const [filters, setFilters] = useState({ days: 30, market_code: "", include_simulated: true });
  const query = useAdminDashboard(filters);
  const rebuild = useRebuildSnapshots();

  const canRevenue =
    access.can("transactions", "view") || access.can("reports", "view") || access.can("invoices", "view");
  const canContent = access.can("analytics", "view") || access.can("titles", "view");
  const canSubscribers =
    access.can("subscribers", "view") || access.can("subscriptions", "view");

  const data = query.data;
  const kpis = data?.kpis;
  const live = data?.live ?? null;

  const growth = (data?.series?.active ?? []).map((row, index) => ({
    day: row.day,
    added: data?.series?.new_subs?.[index]?.value ?? 0,
    churned: data?.series?.churned?.[index]?.value ?? 0,
  }));

  return (
    <div>
      <PageHeader
        title={t("dashboard.title")}
        subtitle={t("dashboard.subtitle")}
        actions={
          <Button
            size="sm"
            variant="secondary"
            loading={rebuild.isPending}
            disabled={!access.can("analytics", "edit")}
            onClick={() =>
              rebuild.mutate(30, {
                onSuccess: (result) =>
                  toast({
                    title: t("dashboard.rebuilt"),
                    description: t("dashboard.rebuilt_summary", {
                      days: result?.days_written ?? 0,
                      rows: result?.snapshot_rows ?? 0,
                    }),
                  }),
                onError: (error) =>
                  toast({
                    title: t("dashboard.rebuild_failed"),
                    description: error?.message,
                  }),
              })
            }
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t("dashboard.rebuild")}
          </Button>
        }
      />

      <div className="mt-5">
        <InsightFilters filters={filters} onChange={setFilters} markets={markets.data?.items ?? []} />
      </div>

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
          {!data?.has_snapshots ? (
            <p className="mt-4 rounded-field border border-warning/30 bg-warning/5 px-3 py-2 text-sm text-warning">
              {t("dashboard.no_snapshots")}
            </p>
          ) : null}

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {canSubscribers ? (
              <>
                <KpiCard label={t("dashboard.kpi.active")} value={kpis.active_subs} />
                <KpiCard label={t("dashboard.kpi.trials")} value={kpis.trials} />
                <KpiCard label={t("dashboard.kpi.new")} value={kpis.new_subs} />
                <KpiCard
                  label={t("dashboard.kpi.churned")}
                  value={`${kpis.churned} · ${kpis.churn_rate}%`}
                />
              </>
            ) : null}
            {canRevenue ? (
              <>
                <KpiCard label={t("dashboard.kpi.mrr")} value={<MoneyList rows={kpis.mrr} />} />
                <KpiCard label={t("dashboard.kpi.revenue")} value={<MoneyList rows={kpis.revenue} />} />
              </>
            ) : null}
            {canContent ? (
              <>
                <KpiCard label={t("dashboard.kpi.plays_today")} value={kpis.plays_today} />
                <KpiCard label={t("dashboard.kpi.watch_hours")} value={`${kpis.watch_hours_7} h`} />
                <KpiCard label={t("dashboard.live.viewers_now")} value={live?.viewers_now ?? 0} />
                <KpiCard
                  label={t("dashboard.live.minutes_today")}
                  value={`${live?.minutes_today ?? 0} min`}
                />
              </>
            ) : null}
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {canSubscribers ? (
              <ChartCard
                title={t("dashboard.chart.active")}
                subtitle={t("dashboard.chart.active_sub")}
                action={<Badge variant="neutral">{t("dashboard.last_days", { count: filters.days })}</Badge>}
              >
                <TrendChart data={data?.series?.active ?? []} />
              </ChartCard>
            ) : null}
            {canSubscribers ? (
              <ChartCard
                title={t("dashboard.chart.growth")}
                subtitle={t("dashboard.chart.growth_sub")}
              >
                <GrowthBars data={growth} />
              </ChartCard>
            ) : null}
            {canContent ? <TopShortsCard /> : null}
            {canRevenue ? (
              <ChartCard
                title={t("dashboard.chart.revenue_market")}
                subtitle={t("dashboard.chart.revenue_market_sub")}
              >
                <RankedBars
                  data={(data?.revenue_by_market ?? []).map((row) => ({
                    label: `${row.market_code || "—"} · ${row.currency}`,
                    value: Math.round(Number(row.value) / 100),
                  }))}
                />
              </ChartCard>
            ) : null}
            {canContent ? (
              <ChartCard
                title={t("dashboard.chart.top_titles")}
                subtitle={t("dashboard.chart.top_titles_sub")}
              >
                <RankedBars
                  integer
                  unit={t("dashboard.chart.plays_unit")}
                  data={(data?.top_titles ?? [])
                    .filter((row) => Number(row.plays) > 0)
                    .map((row) => ({
                      label: row.name,
                      value: Number(row.plays),
                    }))}
                />
              </ChartCard>
            ) : null}
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <ChartCard
              title={t("dashboard.live.top_channels")}
              subtitle={t("dashboard.live.top_channels_sub")}
            >
              {live?.top_channels?.length ? (
                <RankedBars
                  integer
                  unit={t("dashboard.live.minutes_unit")}
                  data={live.top_channels.map((row) => ({ label: row.name, value: row.minutes }))}
                />
              ) : (
                <p className="text-sm text-ink-muted">{t("dashboard.live.no_viewing")}</p>
              )}
            </ChartCard>
          </div>

          <div className="mt-6">
            <AlertsPanel alerts={data?.alerts ?? {}} />
          </div>
        </>
      )}
    </div>
  );
}

export default AdminDashboardPage;