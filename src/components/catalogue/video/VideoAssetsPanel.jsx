import { useState } from "react";
import { CheckCircle2, Trash2, XCircle } from "lucide-react";
import { IconButton } from "@/components/ui/DsButton";
import { Badge, DevBadge } from "@/components/ui/DsBadge";
import { Select } from "@/components/ui/DsFields";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { VideoStatusPill } from "@/components/catalogue/video/VideoStatusPill";
import { useAllVideoAssets } from "@/hooks/useVideoAssets";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { useAccess } from "@/hooks/useAccess";
import { videoService } from "@/services/videoService";
import { t } from "@/i18n";

const STATUS_FILTERS = [
  { value: "", label: t("catalogue.video.title") },
  { value: "processing", label: t("catalogue.video.status_processing") },
  { value: "ready", label: t("catalogue.video.status_ready") },
  { value: "failed", label: t("catalogue.video.status_failed") },
];

const ROLE_FILTERS = [
  { value: "", label: t("catalogue.video.role") },
  { value: "main", label: t("catalogue.video.role_main") },
  { value: "trailer", label: t("catalogue.video.role_trailer") },
  { value: "extra", label: t("catalogue.video.role_extra") },
];

/** The whole simulated asset library, with status simulation and delete. */
export function VideoAssetsPanel() {
  const access = useAccess();
  const canEdit = access.can("video_assets", "edit");
  const [status, setStatus] = useState("");
  const [role, setRole] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const query = useAllVideoAssets({ status, asset_role: role });

  const invalidate = [["catalogue", "video-assets"]];
  const ready = useServiceMutation(videoService.simulateReady, {
    successMessageKey: "catalogue.video.simulated",
    invalidateKeys: invalidate,
  });
  const failure = useServiceMutation(videoService.simulateFailure, {
    successMessageKey: "catalogue.video.simulated",
    invalidateKeys: invalidate,
  });
  const remove = useServiceMutation(videoService.remove, {
    successMessageKey: "catalogue.video.deleted",
    invalidateKeys: invalidate,
  });

  const rows = query.data?.items ?? [];

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <div className="w-full sm:w-52">
          <Select value={status} onValueChange={setStatus} options={STATUS_FILTERS} />
        </div>
        <div className="w-full sm:w-44">
          <Select value={role} onValueChange={setRole} options={ROLE_FILTERS} />
        </div>
        <DevBadge className="self-center" />
      </div>

      <div className="mt-4">
        {query.isPending ? (
          <Skeleton className="h-56 w-full" />
        ) : query.isError ? (
          <ErrorState message={query.error?.message} onRetry={() => query.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title={t("catalogue.video.none")} message={t("catalogue.video.subtitle")} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-[13px]">
              <thead>
                <tr className="border-b border-line text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
                  <th className="py-2 text-start font-medium">{t("catalogue.video.role")}</th>
                  <th className="py-2 text-start font-medium">{t("catalogue.rights.window_title")}</th>
                  <th className="py-2 text-start font-medium">{t("catalogue.video.stream_url")}</th>
                  <th className="py-2 text-start font-medium">{t("catalogue.video.status_processing")}</th>
                  <th className="py-2 text-start font-medium">{t("catalogue.video.resolution")}</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pe-3">
                      <Badge variant="neutral">{t(`catalogue.video.role_${row.asset_role}`)}</Badge>
                    </td>
                    <td className="py-2.5 pe-3 text-ink">
                      {row.owner_name || "-"}
                      {row.title_name && row.title_name !== row.owner_name ? (
                        <span className="block text-[12px] text-ink-subtle">{row.title_name}</span>
                      ) : null}
                    </td>
                    <td className="max-w-[260px] truncate py-2.5 pe-3 font-mono text-[12px] text-ink-subtle">
                      {row.playback_ref}
                    </td>
                    <td className="py-2.5 pe-3">
                      <VideoStatusPill status={row.status} />
                    </td>
                    <td className="py-2.5 pe-3 text-ink-muted">{row.max_resolution || "-"}</td>
                    <td className="py-2.5 text-end">
                      <span className="inline-flex gap-1">
                        <IconButton
                          label={t("catalogue.video.simulate_ready")}
                          size="sm"
                          disabled={!canEdit || row.status === "ready"}
                          onClick={() => ready.mutate(row.id)}
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        </IconButton>
                        <IconButton
                          label={t("catalogue.video.simulate_failure")}
                          size="sm"
                          disabled={!canEdit || row.status === "failed"}
                          onClick={() => failure.mutate(row.id)}
                        >
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                        </IconButton>
                        <IconButton
                          label={t("catalogue.video.delete")}
                          size="sm"
                          disabled={!canEdit}
                          onClick={() => setPendingDelete(row)}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </IconButton>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={t("catalogue.video.delete_title")}
        description={t("catalogue.video.delete_body")}
        confirmLabel={t("common.remove")}
        onConfirm={async () => {
          await remove.mutateAsync(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </div>
  );
}

export default VideoAssetsPanel;