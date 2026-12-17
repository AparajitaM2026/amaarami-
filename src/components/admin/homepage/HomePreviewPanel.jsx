import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { EmptyState } from "@/components/ui/States";
import { homepageAdminService } from "@/services/homepageAdminService";
import { t } from "@/i18n";

/**
 * What a signed-out visitor sees, built by the same server logic as the
 * real home page.
 */
export function HomePreviewPanel() {
  const query = useQuery({
    queryKey: ["homepage", "preview"],
    queryFn: () => homepageAdminService.preview(),
  });

  const data = query.data;

  return (
    <aside className="space-y-4 rounded-card border border-line bg-surface p-4">
      <div>
        <h2 className="font-display text-[16px] font-semibold text-ink">
          {t("homepage.preview_title")}
        </h2>
        <p className="mt-1 text-[12px] text-ink-subtle">{t("homepage.preview_hint")}</p>
      </div>

      {query.isPending ? <Skeleton className="h-40 w-full" /> : null}

      {data && !data.rows.length && !data.banners.length ? (
        <EmptyState title={t("homepage.preview_empty")} />
      ) : null}

      {data ? (
        <div className="space-y-3">
          {data.banners.map((banner) => (
            <div key={banner.id} className="rounded-field border border-line bg-surface-elevated p-2">
              <p className="text-[12px] uppercase tracking-[0.08em] text-ink-subtle">
                {t("homepage.banner_label")}
              </p>
              <p className="text-[13px] font-medium text-ink">{banner.headline}</p>
            </div>
          ))}
          {data.rows.map((row) => (
            <div key={row.id} className="space-y-1">
              <p className="text-[13px] font-medium text-ink">{row.name}</p>
              <p className="text-[12px] text-ink-subtle">
                {t("homepage.items_count", { count: row.items.length })} ·{" "}
                {row.items
                  .slice(0, 3)
                  .map((item) => item.name)
                  .join(", ")}
              </p>
            </div>
          ))}
        </div>
      ) : null}
    </aside>
  );
}

export default HomePreviewPanel;