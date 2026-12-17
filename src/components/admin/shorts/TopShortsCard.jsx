import { useQuery } from "@tanstack/react-query";
import { ChartCard } from "@/components/admin/insights/Charts";
import { shortsAdminService } from "@/services/shortsAdminService";
import { t } from "@/i18n";

/** Dashboard card: the shorts people watched most. */
export function TopShortsCard() {
  const query = useQuery({
    queryKey: ["dashboard-top-shorts"],
    queryFn: () => shortsAdminService.stats(),
    staleTime: 60000,
  });
  const items = query.data?.items ?? [];
  const peak = Math.max(1, ...items.map((row) => row.views));

  return (
    <ChartCard title={t("admin.shorts.top_shorts")} subtitle={t("admin.shorts.top_shorts_sub")}>
      {items.length ? (
        <ul className="space-y-2.5">
          {items.map((row) => (
            <li key={row.id} className="space-y-1">
              <div className="flex items-baseline justify-between gap-3 text-[12px]">
                <span className="truncate font-medium text-ink">{row.title}</span>
                <span className="shrink-0 tabular-nums text-ink-muted">
                  {t("admin.shorts.views_count", { count: row.views })}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-brand"
                  style={{ width: `${Math.max(4, Math.round((row.views / peak) * 100))}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-muted">{t("admin.shorts.no_stats")}</p>
      )}
    </ChartCard>
  );
}

export default TopShortsCard;
