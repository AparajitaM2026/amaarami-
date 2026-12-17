import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { VideoStatusPill } from "@/components/catalogue/video/VideoStatusPill";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { videoService } from "@/services/videoService";
import { t } from "@/i18n";

const INVALIDATE = [["catalogue", "video-assets"]];

/** One video: its link, state, length and quality. */
export function VideoAssetCard({ asset, canEdit }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const remove = useServiceMutation(videoService.remove, {
    successMessageKey: "catalogue.video.deleted",
    invalidateKeys: INVALIDATE,
  });

  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="neutral">{t(`catalogue.video.role_${asset.asset_role}`)}</Badge>
        <VideoStatusPill status={asset.status} />
        <span className="ms-auto flex gap-2">
          <Button
            size="sm"
            variant="ghost"
            disabled={!canEdit}
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {t("catalogue.video.delete")}
          </Button>
        </span>
      </div>

      <p className="mt-2 break-all font-mono text-[12px] text-ink-subtle">{asset.playback_ref}</p>
      <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-ink-muted">
        <div className="flex gap-1.5">
          <dt className="text-ink-subtle">{t("catalogue.video.duration")}</dt>
          <dd>{asset.duration_sec ? `${Math.round(asset.duration_sec)} s` : "-"}</dd>
        </div>
        <div className="flex gap-1.5">
          <dt className="text-ink-subtle">{t("catalogue.video.resolution")}</dt>
          <dd>{asset.max_resolution || "-"}</dd>
        </div>
      </dl>
      {asset.error_message ? (
        <p className="mt-2 text-[12px] text-danger">{asset.error_message}</p>
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t("catalogue.video.delete_title")}
        description={t("catalogue.video.delete_body")}
        confirmLabel={t("common.remove")}
        onConfirm={() => remove.mutateAsync(asset.id)}
      />
    </div>
  );
}

export default VideoAssetCard;