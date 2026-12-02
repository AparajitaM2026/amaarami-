import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChartCard } from "@/components/admin/insights/Charts";
import { Select } from "@/components/ui/DsFields";
import { shortsAdminService } from "@/services/shortsAdminService";
import { t } from "@/i18n";

/** Dashboard card: the shorts people watched most, filtered by type. */
export function TopShortsCard() {
  const [shortType, setShortType] = useState("");
  const query = useQuery({
    queryKey: ["dashboard-top-shorts", shortType],
    queryFn: () => shortsAdminService.stats({ period_days: 7, short_type: shortType || undefined }),
    staleTime: 60000,
  });

  const items = query.data?.items ?? [];
  const peak = Math.max(1, ...items.map((row) => row.views));

  return (
    <ChartCard title={t("admin.shorts.top_shorts")} subtitle={t("admin.shorts.top_shorts_sub")}>
      <div className="mb-3">
        <Select
          ariaLabel={t("admin.shorts.filter_type")}
          value={shortType}
          onValueChange={setShortType}
          className="h-9"
          options={[
            { value: "", label: t("admin.shorts.type_all") },
            { value: "clip", label: t("admin.shorts.type_clip") },
            { value: "original", label: t("admin.shorts.type_original") },
          ]}
        />
      </div>

      {items.length ? (
        <ul className="space-y-2.5">
          {items.map((row) => (
            <li key={row.short_id} className="space-y-1">
              <div className="flex items-baseline justify-between gap-3 text-[12px]">
                <span className="clamp-2 font-medium text-ink">{row.title}</span>
                <span className="shrink-0 keep-ltr tabular-nums text-ink-muted">
                  {row.views} ·{" "}
                  {row.short_type === "original"
                    ? `${row.cta_rate ?? 0}% ${t("admin.shorts.cta_short")}`
                    : `${row.click_through_rate ?? 0}%`}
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