import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { shortsAdminService } from "@/services/shortsAdminService";
import { t } from "@/i18n";

function Metric({ label, value }) {
  return (
    <div className="rounded-card border border-line bg-surface p-3">
      <p className="text-[12px] text-ink-muted">{label}</p>
      <p className="mt-1 keep-ltr font-display text-d4 tabular-nums text-ink">{value}</p>
    </div>
  );
}

/** Analytics tab: the numbers the nightly job wrote, plus the daily chart. */
export function ShortAnalyticsPanel({ shortId }) {
  const query = useQuery({
    queryKey: ["admin-shorts-stats", shortId],
    enabled: Boolean(shortId),
    queryFn: () => shortsAdminService.stats({ short_id: shortId, period_days: 30 }),
  });

  if (query.isLoading) return <Skeleton className="h-48 w-full rounded-card" />;
  const totals = query.data?.totals ?? {};
  const series = query.data?.series ?? [];
  const peak = Math.max(1, ...series.map((row) => row.views));
  // Conversion means different things: a clip sends people to its title, an
  // original only ever has its own button.
  const isOriginal = query.data?.short_type === "original";

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <Metric label={t("admin.shorts.impressions")} value={totals.impressions ?? 0} />
        <Metric label={t("admin.shorts.views_3s")} value={totals.views ?? 0} />
        <Metric label={t("admin.shorts.avg_watch")} value={`${totals.avg_watch_pct ?? 0}%`} />
        <Metric label={t("admin.shorts.completion_rate")} value={`${totals.completion_rate ?? 0}%`} />
        <Metric label={t("admin.shorts.likes")} value={totals.likes ?? 0} />
        <Metric label={t("admin.shorts.shares")} value={totals.shares ?? 0} />
        {isOriginal ? (
          <>
            <Metric label={t("admin.shorts.cta_clicks")} value={totals.cta_clicks ?? 0} />
            <Metric label={t("admin.shorts.plans_clicks")} value={totals.plans_clicks ?? 0} />
            <Metric label={t("admin.shorts.cta_rate")} value={`${totals.cta_rate ?? 0}%`} />
          </>
        ) : (
          <>
            <Metric label={t("admin.shorts.full_title_clicks")} value={totals.full_title_clicks ?? 0} />
            <Metric label={t("admin.shorts.full_title_plays")} value={totals.full_title_plays ?? 0} />
            <Metric label={t("admin.shorts.ctr")} value={`${totals.click_through_rate ?? 0}%`} />
            <Metric label={t("admin.shorts.conversion")} value={`${totals.conversion_rate ?? 0}%`} />
          </>
        )}
      </div>

      {series.length ? (
        <div className="rounded-card border border-line bg-surface p-4">
          <p className="mb-3 text-[12px] font-medium text-ink-muted">{t("admin.shorts.period")}</p>
          <div className="flex h-32 items-end gap-1">
            {series.map((row) => (
              <div key={row.date} className="flex flex-1 flex-col items-center gap-1">
                <div
                  className="w-full rounded-t-sm bg-brand/70"
                  style={{ height: `${Math.round((row.views / peak) * 100)}%` }}
                  title={`${row.date}: ${row.views}`}
                />
                <span className="text-[10px] text-ink-subtle">{row.date.slice(5)}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-sm text-ink-muted">{t("admin.shorts.no_stats")}</p>
      )}
    </div>
  );
}

export default ShortAnalyticsPanel;