import { useState } from "react";
import { Badge } from "@/components/ui/DsBadge";
import { Button } from "@/components/ui/DsButton";
import { DataTable } from "@/components/ui/DataTable";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/use-toast";
import { BroadcastWizard } from "./BroadcastWizard";
import { useBroadcastMutations, useBroadcasts } from "@/hooks/useNotificationAdmin";
import { useAccess } from "@/hooks/useAccess";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const VARIANT = {
  draft: "neutral",
  scheduled: "warning",
  sending: "info",
  sent: "success",
  cancelled: "neutral",
  failed: "danger",
};

const EMPTY = {
  id: "",
  name: "",
  subject: "",
  body: "",
  channel_inapp: true,
  channel_email: false,
  is_promotional: false,
  audience: { markets: [], countries: [], plan_ids: [], subscription_statuses: [] },
};

/** Broadcasts tab: compose, test, send, cancel and watch the audience numbers. */
export function BroadcastsPanel() {
  const { toast } = useToast();
  const access = useAccess();
  const canSend = access.can("broadcasts", "approve") && access.isSuperAdmin;
  const canCompose = access.can("broadcasts", "create");
  const query = useBroadcasts();
  const { save, preview, send, test, cancel } = useBroadcastMutations();
  const [wizard, setWizard] = useState({ open: false, value: EMPTY });
  const [confirm, setConfirm] = useState({ open: false, row: null });

  const rows = query.data?.items ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-muted">{t("adminNotif.broadcast.hint")}</p>
        <Button size="sm" disabled={!canCompose} onClick={() => setWizard({ open: true, value: EMPTY })}>
          {t("adminNotif.broadcast.new")}
        </Button>
      </div>

      <DataTable
        loading={query.isPending}
        error={query.isError ? query.error?.message : null}
        onRetry={query.refetch}
        rows={rows}
        emptyTitle={t("adminNotif.broadcast.empty")}
        columns={[
          { key: "name", header: t("adminNotif.broadcast.name"), render: (row) => row.name },
          {
            key: "status",
            header: t("adminSupport.col.status"),
            render: (row) => (
              <Badge variant={VARIANT[row.status] ?? "neutral"}>{t(`adminNotif.broadcast.status.${row.status}`)}</Badge>
            ),
          },
          {
            key: "audience",
            header: t("adminNotif.broadcast.audience"),
            render: (row) =>
              t("adminNotif.audience.count", { count: row.recipients_count ?? 0 }) +
              (row.excluded_no_consent ? ` · ${t("adminNotif.audience.excluded", { count: row.excluded_no_consent })}` : ""),
          },
          {
            key: "scheduled_at",
            header: t("adminNotif.broadcast.scheduled"),
            render: (row) =>
              row.scheduled_at ? formatLocal(row.scheduled_at, { dateStyle: "medium", timeStyle: "short" }) : "—",
          },
          {
            key: "sent_at",
            header: t("adminNotif.broadcast.sent"),
            render: (row) => (row.sent_at ? formatLocal(row.sent_at, { dateStyle: "medium", timeStyle: "short" }) : "—"),
          },
          {
            key: "actions",
            header: "",
            render: (row) => (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" disabled={!canCompose} onClick={() => setWizard({ open: true, value: row })}>
                  {canCompose ? t("common.edit") : t("common.view")}
                </Button>
                {["draft", "scheduled"].includes(row.status) && canSend ? (
                  <Button size="sm" onClick={() => setConfirm({ open: true, row })}>
                    {t("adminNotif.broadcast.send_now")}
                  </Button>
                ) : null}
                {row.status === "scheduled" && canSend ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      await cancel.mutateAsync(row.id);
                      toast({ title: t("adminNotif.broadcast.cancelled") });
                    }}
                  >
                    {t("adminNotif.broadcast.cancel")}
                  </Button>
                ) : null}
              </div>
            ),
          },
        ]}
      />

      {wizard.open ? (
        <BroadcastWizard
          open={wizard.open}
          value={wizard.value}
          busy={save.isPending}
          onOpenChange={(open) => setWizard((current) => ({ ...current, open }))}
          onPreview={async (payload) => (await preview.mutateAsync(payload)) ?? {}}
          onSave={async (payload) => {
            await save.mutateAsync(payload);
            toast({ title: t("adminNotif.broadcast.saved") });
          }}
          onTest={async (payload) => {
            const result = await test.mutateAsync(payload);
            toast({ title: t("adminNotif.broadcast.test_sent", { to: result?.sent_to ?? "" }) });
          }}
        />
      ) : null}

      <ConfirmDialog
        open={confirm.open}
        onOpenChange={(open) => setConfirm((current) => ({ ...current, open }))}
        title={t("adminNotif.broadcast.confirm_title")}
        description={t("adminNotif.broadcast.confirm_body", { count: confirm.row?.recipients_count ?? 0 })}
        confirmLabel={t("adminNotif.broadcast.send_now")}
        danger={false}
        onConfirm={async () => {
          await send.mutateAsync(confirm.row.id);
          toast({ title: t("adminNotif.broadcast.sent_done") });
        }}
      />
    </div>
  );
}

export default BroadcastsPanel;