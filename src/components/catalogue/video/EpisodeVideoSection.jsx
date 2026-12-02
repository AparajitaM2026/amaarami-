import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { VideoAssetCard } from "@/components/catalogue/video/VideoAssetCard";
import { AddVideoAssetModal } from "@/components/catalogue/video/AddVideoAssetModal";
import { useOwnerVideoAssets } from "@/hooks/useVideoAssets";
import { t } from "@/i18n";

/** The episode's own video, its subtitles and audio tracks, inside the episode form. */
export function EpisodeVideoSection({ episodeId, canEdit }) {
  const query = useOwnerVideoAssets("episode", episodeId);
  const [adding, setAdding] = useState(false);

  if (!episodeId) return null;

  const items = query.data?.items ?? [];
  const main = items.find((row) => row.asset_role === "main") ?? null;

  return (
    <section className="space-y-2 border-t border-line pt-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-sm font-semibold text-ink">
          {t("catalogue.video.episode_section")}
        </h3>
        {main ? null : (
          <Button size="sm" variant="secondary" disabled={!canEdit} onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t("catalogue.video.add")}
          </Button>
        )}
      </div>
      {query.isPending ? (
        <p className="text-[12px] text-ink-subtle">{t("common.loading")}</p>
      ) : main ? (
        <VideoAssetCard asset={main} canEdit={canEdit} />
      ) : (
        <p className="text-[12px] text-ink-subtle">{t("catalogue.video.none")}</p>
      )}
      <AddVideoAssetModal
        open={adding}
        onOpenChange={setAdding}
        ownerType="episode"
        ownerId={episodeId}
        defaultRole="main"
      />
    </section>
  );
}

export default EpisodeVideoSection;