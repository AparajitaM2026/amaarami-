import { useState } from "react";
import { Plus, Video } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { VideoAssetCard } from "@/components/catalogue/video/VideoAssetCard";
import { AddVideoAssetModal } from "@/components/catalogue/video/AddVideoAssetModal";
import { useOwnerVideoAssets } from "@/hooks/useVideoAssets";
import { TITLE_TYPE } from "@/domain/enums";
import { t } from "@/i18n";

/** The Video tab: the main video and the trailer. */
export function VideoTab({ title, canEdit }) {
  const query = useOwnerVideoAssets("title", title.id);
  const [adding, setAdding] = useState(null);

  if (query.isPending) return <Skeleton className="h-48 w-full" />;
  if (query.isError) {
    return <ErrorState message={query.error?.message} onRetry={() => query.refetch()} />;
  }

  const items = query.data?.items ?? [];
  const main = items.find((row) => row.asset_role === "main") ?? null;
  const others = items.filter((row) => row.id !== main?.id);

  return (
    <div className="space-y-5">
      <p className="text-[12px] text-ink-subtle">{t("catalogue.video.subtitle")}</p>

      <section>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-ink">{t("catalogue.video.main")}</h3>
          {title.type === TITLE_TYPE[1] ? null : (
            <Button size="sm" disabled={!canEdit} onClick={() => setAdding("main")}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t(main ? "catalogue.video.replace" : "catalogue.video.add")}
            </Button>
          )}
        </div>
        {main ? (
          <VideoAssetCard asset={main} canEdit={canEdit} />
        ) : (
          <p className="flex items-center gap-2 rounded-card border border-dashed border-line px-4 py-6 text-[13px] text-ink-subtle">
            <Video className="h-4 w-4" aria-hidden="true" />
            {t(title.type === TITLE_TYPE[1] ? "catalogue.video.series_main" : "catalogue.video.none")}
          </p>
        )}
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-ink">{t("catalogue.video.others")}</h3>
          <Button size="sm" variant="secondary" disabled={!canEdit} onClick={() => setAdding("trailer")}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t(others.length ? "catalogue.video.replace" : "catalogue.video.add_other")}
          </Button>
        </div>
        {others.length === 0 ? (
          <p className="text-[13px] text-ink-subtle">{t("catalogue.video.none")}</p>
        ) : (
          <div className="space-y-3">
            {others.map((asset) => (
              <VideoAssetCard key={asset.id} asset={asset} canEdit={canEdit} />
            ))}
          </div>
        )}
      </section>

      <AddVideoAssetModal
        open={Boolean(adding)}
        onOpenChange={(open) => !open && setAdding(null)}
        ownerType="title"
        ownerId={title.id}
        defaultRole={adding ?? "main"}
      />
    </div>
  );
}

export default VideoTab;