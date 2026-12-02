import { useState } from "react";
import { CheckCircle2, Trash2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { Badge, DevBadge } from "@/components/ui/DsBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { VideoStatusPill } from "@/components/catalogue/video/VideoStatusPill";
import { SubtitleSection } from "@/components/catalogue/video/SubtitleSection";
import { AudioTracksSection } from "@/components/catalogue/video/AudioTracksSection";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { videoService } from "@/services/videoService";
import { t } from "@/i18n";

const INVALIDATE = [["catalogue", "video-assets"]];

/** One asset and, unless compact, its subtitles and audio tracks. */
export function VideoAssetCard({ asset, canEdit, compact = false }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const ready = useServiceMutation(videoService.simulateReady, {
    successMessageKey: "catalogue.video.simulated",
    invalidateKeys: INVALIDATE,
  });
  const failure = useServiceMutation(videoService.simulateFailure, {
    successMessageKey: "catalogue.video.simulated",
    invalidateKeys: INVALIDATE,
  });
  const remove = useServiceMutation(videoService.remove, {
    successMessageKey: "catalogue.video.deleted",
    invalidateKeys: INVALIDATE,
  });

  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="neutral">{t(`catalogue.video.role_${asset.asset_role}`)}</Badge>
        <VideoStatusPill status={asset.status} />
        <DevBadge />
        <span className="ms-auto flex gap-2">
          {asset.status !== "ready" ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={!canEdit}
              loading={ready.isPending}
              onClick={() => ready.mutate(asset.id)}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {t("catalogue.video.simulate_ready")}
            </Button>
          ) : null}
          {asset.status !== "failed" ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={!canEdit}
              loading={failure.isPending}
              onClick={() => failure.mutate(asset.id)}
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              {t("catalogue.video.simulate_failure")}
            </Button>
          ) : null}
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
        <div className="flex gap-1.5">
          <dt className="text-ink-subtle">{t("catalogue.video.drm")}</dt>
          <dd>{asset.has_drm ? t("common.yes") : t("catalogue.video.drm_none")}</dd>
        </div>
      </dl>
      {asset.error_message ? (
        <p className="mt-2 text-[12px] text-danger">{asset.error_message}</p>
      ) : null}

      {compact ? null : (
        <div className="mt-4 space-y-4">
          <SubtitleSection asset={asset} canEdit={canEdit} />
          <AudioTracksSection asset={asset} canEdit={canEdit} />
        </div>
      )}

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