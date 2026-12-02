import { useState } from "react";
import { DataTable } from "@/components/ui/DataTable";
import { KpiCard } from "@/components/ui/KpiCard";
import { Badge } from "@/components/ui/DsBadge";
import { Tabs, TabPanel } from "@/components/ui/DsTabs";
import { SAMPLE_TABLE_ROWS, STATUS_VARIANT } from "@/pages/dev/sampleData";
import { t } from "@/i18n";

const COLUMNS = [
  { key: "title", header: t("ds.column_title"), sortable: true },
  { key: "type", header: t("ds.column_type"), sortable: true },
  {
    key: "status",
    header: t("ds.column_status"),
    render: (row) => <Badge variant={STATUS_VARIANT[row.status] || "neutral"}>{row.status}</Badge>,
  },
  { key: "updated", header: t("ds.column_updated"), sortable: true, className: "text-ink-muted" },
];

export function DataShowcase() {
  const [sort, setSort] = useState({ key: "updated", direction: "desc" });
  const [selected, setSelected] = useState([]);

  const rows = [...SAMPLE_TABLE_ROWS].sort((a, b) => {
    const left = String(a[sort.key] ?? "");
    const right = String(b[sort.key] ?? "");
    return sort.direction === "asc" ? left.localeCompare(right) : right.localeCompare(left);
  });

  const toggleSort = (key) =>
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === "asc" ? "desc" : "asc" }
        : { key, direction: "asc" },
    );

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <h2 className="font-display text-[20px] font-semibold text-ink">KPI cards</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <KpiCard
            label={t("ds.kpi_subscribers")}
            value="12,480"
            delta={{ value: 4.2, direction: "up" }}
          >
            <div className="flex h-10 items-end gap-1" aria-hidden="true">
              {[38, 52, 44, 61, 55, 72, 68, 80].map((height, index) => (
                <div
                  key={index}
                  className="flex-1 rounded-sm bg-brand/60"
                  style={{ height: `${height}%` }}
                />
              ))}
            </div>
          </KpiCard>
          <KpiCard label={t("ds.kpi_churn")} value="1.8%" delta={{ value: 0.4, direction: "down" }} />
          <KpiCard label={t("ds.kpi_watch_time")} value="842 h" loading />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-[20px] font-semibold text-ink">Data table</h2>
        <Tabs
          defaultValue="rows"
          items={[
            { value: "rows", label: "Rows" },
            { value: "loading", label: t("ds.loading") },
            { value: "empty", label: t("ds.empty") },
            { value: "error", label: t("ds.error") },
          ]}
        >
          <TabPanel value="rows">
            <DataTable
              columns={COLUMNS}
              rows={rows}
              sort={sort}
              onSort={toggleSort}
              selectable
              selectedIds={selected}
              onSelectionChange={setSelected}
            />
          </TabPanel>
          <TabPanel value="loading">
            <DataTable columns={COLUMNS} rows={[]} loading />
          </TabPanel>
          <TabPanel value="empty">
            <DataTable columns={COLUMNS} rows={[]} emptyTitle={t("ds.empty")} emptyMessage={t("ds.empty_message")} />
          </TabPanel>
          <TabPanel value="error">
            <DataTable columns={COLUMNS} rows={[]} error={t("ds.error_message")} onRetry={() => undefined} />
          </TabPanel>
        </Tabs>
      </section>
    </div>
  );
}

export default DataShowcase;