import { useQuery } from "@tanstack/react-query";
import { DataTable } from "@/components/ui/DataTable";
import { videoService } from "@/services/videoService";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const columns = [
  {
    key: "occurred_at",
    header: t("catalogue.video.error_time"),
    render: (row) => (
      <span className="whitespace-nowrap text-[12px] text-ink-muted">{formatLocal(row.occurred_at)}</span>
    ),
  },
  { key: "title_name", header: t("catalogue.video.error_title_col"), render: (row) => row.title_name || "—" },
  {
    key: "error_code",
    header: t("catalogue.video.error_code"),
    render: (row) => <span className="font-mono text-[12px] text-danger">{row.error_code}</span>,
  },
  {
    key: "message",
    header: t("catalogue.video.error_message"),
    render: (row) => <span className="text-[12px] text-ink-muted">{row.message || "—"}</span>,
  },
  { key: "browser", header: t("catalogue.video.error_browser"), render: (row) => row.browser || "—" },
  { key: "player_version", header: t("catalogue.video.error_player"), render: (row) => row.player_version || "—" },
];

/** Video Assets → Playback errors: the latest player failures. */
export function PlaybackErrorsPanel() {
  const query = useQuery({
    queryKey: ["catalogue", "playback-errors"],
    queryFn: () => videoService.playbackErrors(50),
  });

  return (
    <DataTable
      columns={columns}
      rows={query.data?.items ?? []}
      loading={query.isPending}
      error={query.isError ? query.error?.message : null}
      onRetry={() => query.refetch()}
      emptyTitle={t("catalogue.video.errors_empty")}
      emptyMessage={t("catalogue.video.errors_empty_help")}
    />
  );
}

export default PlaybackErrorsPanel;