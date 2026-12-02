import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Radio } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/States";
import { useAccess } from "@/hooks/useAccess";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { accountService } from "@/services/accountService";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

/** Admin → Profiles & devices: every live playback session of one account. */
export function ActiveStreamsSection({ accountId }) {
  const access = useAccess();
  const canEdit = access.can("profiles_devices", "edit");
  const queryClient = useQueryClient();
  const key = ["admin", "account-streams", accountId];
  const query = useQuery({
    queryKey: key,
    queryFn: () => accountService.listStreams(accountId),
    enabled: Boolean(accountId),
  });

  const end = useServiceMutation(accountService.endStream, {
    successMessageKey: "admin.profiles_devices_page.stream_ended",
    invalidateKeys: [key],
  });

  const columns = [
    { key: "profile_name", header: t("admin.profiles_devices_page.profiles"), render: (row) => row.profile_name || "—" },
    { key: "device_name", header: t("admin.profiles_devices_page.device"), render: (row) => row.device_name || "—" },
    { key: "title_name", header: t("catalogue.video.error_title_col"), render: (row) => row.title_name || "—" },
    { key: "country", header: t("admin.profiles_devices_page.country"), render: (row) => row.country || "—" },
    {
      key: "started_at",
      header: t("admin.profiles_devices_page.started"),
      render: (row) => (
        <span className="whitespace-nowrap text-[12px] text-ink-muted">{formatLocal(row.started_at)}</span>
      ),
    },
    {
      key: "last_heartbeat_at",
      header: t("admin.profiles_devices_page.last_seen"),
      render: (row) => (
        <span className="whitespace-nowrap text-[12px] text-ink-muted">{formatLocal(row.last_heartbeat_at)}</span>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (row) =>
        canEdit ? (
          <Button
            variant="ghost"
            size="sm"
            className="text-danger"
            loading={end.isPending && end.variables === row.session_id}
            onClick={() =>
              end.mutate(row.session_id, {
                onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
              })
            }
          >
            {t("admin.profiles_devices_page.end_stream")}
          </Button>
        ) : null,
    },
  ];

  const rows = query.data?.items ?? [];

  return (
    <div>
      <h2 className="font-display text-[15px] font-semibold text-ink">
        {t("admin.profiles_devices_page.streams")}
      </h2>
      <div className="mt-3">
        {!query.isPending && !query.isError && rows.length === 0 ? (
          <EmptyState
            icon={Radio}
            title={t("admin.profiles_devices_page.streams_empty")}
            message={t("admin.profiles_devices_page.streams_empty_help")}
          />
        ) : (
          <DataTable
            columns={columns}
            rows={rows}
            loading={query.isPending}
            error={query.isError ? query.error?.message : null}
            onRetry={() => query.refetch()}
          />
        )}
      </div>
    </div>
  );
}

export default ActiveStreamsSection;