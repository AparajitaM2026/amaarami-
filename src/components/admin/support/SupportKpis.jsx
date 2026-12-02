import { KpiCard } from "@/components/ui/KpiCard";
import { t } from "@/i18n";

/** The four numbers above the ticket inbox. */
export function SupportKpis({ kpis, loading }) {
  const hours = kpis?.avg_first_response_hours;
  const csat = kpis?.csat_average;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <KpiCard label={t("adminSupport.kpi.open")} value={kpis?.open ?? 0} loading={loading} />
      <KpiCard label={t("adminSupport.kpi.overdue")} value={kpis?.overdue ?? 0} loading={loading} />
      <KpiCard
        label={t("adminSupport.kpi.first_response")}
        value={hours == null ? "—" : t("adminSupport.kpi.hours", { value: hours })}
        loading={loading}
      />
      <KpiCard
        label={t("adminSupport.kpi.csat")}
        value={csat == null ? "—" : t("adminSupport.kpi.csat_value", { value: csat })}
        loading={loading}
      >
        <p className="text-[12px] text-ink-subtle">
          {t("adminSupport.kpi.csat_n", { count: kpis?.csat_responses ?? 0 })}
        </p>
      </KpiCard>
    </div>
  );
}

export default SupportKpis;