import { useState } from "react";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Tabs, TabPanel } from "@/components/ui/DsTabs";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { ErrorState } from "@/components/ui/States";
import { ChartCard, RankedBars, TrendChart } from "@/components/admin/insights/Charts";
import { InsightFilters } from "@/components/admin/insights/InsightFilters";
import { useReport } from "@/hooks/useAdminAnalytics";
import { useAdminMarkets } from "@/hooks/useAdminMarkets";
import { exportService } from "@/services/exportService";
import { formatMoney } from "@/domain/money";
import { t } from "@/i18n";

function Table({ columns, rows, empty }) {
  if (!rows?.length) return <p className="py-6 text-center text-sm text-ink-muted">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
            {columns.map((column) => (
              <th key={column.key} scope="col" className="py-2 text-start font-medium">
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.key ?? row.day ?? index} className="border-b border-line/60 last:border-0">
              {columns.map((column) => (
                <td key={column.key} className="py-2 text-ink">
                  {column.render ? column.render(row) : row[column.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function moneyRows(rows) {
  return (rows ?? []).map((row) => ({
    key: row.currency,
    label: row.currency,
    value: formatMoney(row.value, row.currency),
  }));
}

/** One report: filters, chart, table and Export CSV. */
function ReportBody({ report, filters }) {
  const query = useReport({ report, ...filters });
  const data = query.data;

  if (query.isPending) return <Skeleton className="h-64 w-full rounded-card" />;
  if (query.isError) return <ErrorState message={query.error?.message} onRetry={query.refetch} />;

  const csv = (columns, rows, name) =>
    exportService.downloadRows({ filename: `${name}-${data?.range?.to ?? ""}.csv`, columns, rows });

  if (report === "subscriptions") {
    return (
      <div className="space-y-4">
        <ChartCard title={t("reports.new_over_time")}>
          <TrendChart data={data.series} />
        </ChartCard>
        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-[16px] font-semibold text-ink">{t("reports.by_status")}</h2>
            <div className="mt-3">
              <Table
                columns={[
                  { key: "key", header: t("reports.column") },
                  { key: "count", header: t("reports.count") },
                ]}
                rows={data.by_status}
                empty={t("common.empty_title")}
              />
            </div>
          </section>
          <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-[16px] font-semibold text-ink">{t("reports.by_plan")}</h2>
            <div className="mt-3">
              <Table
                columns={[
                  { key: "key", header: t("reports.column") },
                  { key: "count", header: t("reports.count") },
                ]}
                rows={data.by_plan}
                empty={t("common.empty_title")}
              />
            </div>
          </section>
          <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-[16px] font-semibold text-ink">{t("reports.by_market")}</h2>
            <div className="mt-3">
              <Table
                columns={[
                  { key: "key", header: t("reports.column") },
                  { key: "count", header: t("reports.count") },
                ]}
                rows={data.by_market}
                empty={t("common.empty_title")}
              />
            </div>
          </section>
          <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-[16px] font-semibold text-ink">{t("reports.by_source")}</h2>
            <div className="mt-3">
              <Table
                columns={[
                  { key: "key", header: t("reports.column") },
                  { key: "count", header: t("reports.count") },
                ]}
                rows={data.by_source}
                empty={t("common.empty_title")}
              />
            </div>
          </section>
        </div>
        <Button
          size="sm"
          variant="secondary"
          onClick={() =>
            csv(
              [
                { key: "day", header: "day" },
                { key: "value", header: "new_subscriptions" },
              ],
              data.series,
              "subscriptions",
            )
          }
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          {t("reports.export_csv")}
        </Button>
      </div>
    );
  }

  if (report === "revenue") {
    return (
      <div className="space-y-4">
        <ChartCard title={t("reports.revenue_over_time")}>
          <TrendChart data={data.series} />
        </ChartCard>
        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-[16px] font-semibold text-ink">{t("reports.by_currency")}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {moneyRows(data.total).map((row) => (
                <li key={row.key} className="flex justify-between">
                  <span className="text-ink-muted">{row.label}</span>
                  <span className="text-ink">{row.value}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-[16px] font-semibold text-ink">{t("reports.by_plan")}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {(data.by_plan ?? []).map((row) => (
                <li key={row.plan_name} className="flex justify-between">
                  <span className="text-ink-muted">{row.plan_name}</span>
                  <span className="text-ink">{(row.value / 100).toFixed(2)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <ChartCard title={t("reports.by_market")}>
          <RankedBars
            data={(data.by_market ?? []).map((row) => ({
              label: `${row.market_code} · ${row.currency}`,
              value: Math.round(row.value / 100),
            }))}
          />
        </ChartCard>
        <section className="rounded-card border border-line bg-surface p-5">
          <h2 className="font-display text-[16px] font-semibold text-ink">{t("reports.refunds")}</h2>
          <div className="mt-3">
            <Table
              columns={[
                { key: "account_email", header: t("subscribers.col.email") },
                { key: "amount_minor", header: t("subscribers.detail.amount") },
                { key: "status", header: t("subscribers.col.status") },
                { key: "created_date", header: t("subscribers.detail.date") },
              ]}
              rows={data.refunds?.rows}
              empty={t("reports.no_refunds")}
            />
          </div>
        </section>
      </div>
    );
  }

  if (report === "content") {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-[16px] font-semibold text-ink">{t("reports.completion_rate")}</h2>
            <p className="mt-2 font-display text-d3 text-ink">{data.completion_rate}%</p>
            <p className="text-[12px] text-ink-muted">
              {t("reports.completions_of_plays", { completions: data.completions, plays: data.plays })}
            </p>
          </section>
          <ChartCard title={t("reports.watch_hours_genre")}>
            <RankedBars
              data={(data.watch_hours_by_genre ?? []).map((row) => ({
                label: row.genre,
                value: row.watch_hours,
              }))}
            />
          </ChartCard>
        </div>
        <section className="rounded-card border border-line bg-surface p-5">
          <h2 className="font-display text-[16px] font-semibold text-ink">{t("reports.top_titles")}</h2>
          <div className="mt-3">
            <Table
              columns={[
                { key: "name", header: t("reports.title") },
                { key: "plays", header: t("reports.plays") },
                { key: "unique_profiles", header: t("reports.unique_profiles") },
                { key: "watch_hours", header: t("reports.watch_hours") },
              ]}
              rows={data.top_titles}
              empty={t("common.empty_title")}
            />
          </div>
        </section>
      </div>
    );
  }

  return (
    <section className="rounded-card border border-line bg-surface p-5">
      <h2 className="font-display text-[16px] font-semibold text-ink">{t("reports.coupon_usage")}</h2>
      <div className="mt-3">
        <Table
          columns={[
            { key: "code", header: t("coupons.code") },
            { key: "coupon_type", header: t("coupons.type") },
            { key: "redemptions", header: t("reports.redemptions") },
            {
              key: "discount",
              header: t("reports.discount_given"),
              render: (row) =>
                (row.discount ?? [])
                  .map((entry) => formatMoney(entry.value, entry.currency))
                  .join(" · ") || "—",
            },
          ]}
          rows={data.rows}
          empty={t("reports.no_coupons")}
        />
      </div>
    </section>
  );
}

/** /admin/insights/reports — subscriptions, revenue, content and coupons. */
export function ReportsPage() {
  const markets = useAdminMarkets();
  const [report, setReport] = useState("subscriptions");
  const [filters, setFilters] = useState({ days: 30, market_code: "", include_simulated: true });

  return (
    <div>
      <PageHeader title={t("reports.title")} subtitle={t("reports.subtitle")} />
      <div className="mt-5">
        <InsightFilters filters={filters} onChange={setFilters} markets={markets.data?.items ?? []} />
      </div>
      <Tabs
        className="mt-6"
        value={report}
        onValueChange={setReport}
        items={[
          { value: "subscriptions", label: t("reports.tab.subscriptions") },
          { value: "revenue", label: t("reports.tab.revenue") },
          { value: "content", label: t("reports.tab.content") },
          { value: "coupons", label: t("reports.tab.coupons") },
        ]}
      >
        <TabPanel value="subscriptions">
          <ReportBody report="subscriptions" filters={filters} />
        </TabPanel>
        <TabPanel value="revenue">
          <ReportBody report="revenue" filters={filters} />
        </TabPanel>
        <TabPanel value="content">
          <ReportBody report="content" filters={filters} />
        </TabPanel>
        <TabPanel value="coupons">
          <ReportBody report="coupons" filters={filters} />
        </TabPanel>
      </Tabs>
    </div>
  );
}

export default ReportsPage;