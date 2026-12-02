import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { DataTable } from "@/components/ui/DataTable";
import { Textarea } from "@/components/ui/DsFields";
import { Modal } from "@/components/ui/DsModal";
import { QueryState } from "@/components/ui/QueryState";
import { AvailabilityLabel } from "@/components/catalogue/AvailabilityLabel";
import { usePublishingQueue } from "@/hooks/useCatalogueTitles";
import { useAccess } from "@/hooks/useAccess";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { TITLE_TYPE } from "@/domain/enums";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const formatWhen = (value) => formatLocal(value) || "—";

/** /admin/content/publishing — titles waiting for review. */
export function PublishingQueuePage() {
  const query = usePublishingQueue();
  const access = useAccess();
  const canApprove = access.can("publishing", "approve");
  const [pending, setPending] = useState(null);
  const [comment, setComment] = useState("");

  const change = useServiceMutation(catalogueService.changeStatus, {
    successMessageKey: "catalogue.workflow.changed",
    invalidateKeys: [["catalogue", "publishing-queue"], ["catalogue", "titles"]],
  });

  const rows = query.data?.items ?? [];

  const columns = [
    {
      key: "name",
      header: t("catalogue.title.name"),
      render: (row) => (
        <Link
          to={row.type === TITLE_TYPE[1] ? "/admin/content/series/$titleId" : "/admin/content/titles/$titleId"}
          params={{ titleId: row.id }}
          className="text-sm text-ink hover:text-brand"
        >
          {row.name || row.original_title}
        </Link>
      ),
    },
    {
      key: "type",
      header: t("catalogue.title.type"),
      render: (row) => (
        <span className="text-[13px] text-ink-muted">
          {t(row.type === TITLE_TYPE[1] ? "catalogue.type.series" : "catalogue.type.movie")}
        </span>
      ),
    },
    {
      key: "availability",
      header: t("catalogue.title.availability"),
      render: (row) => <AvailabilityLabel mode={row.territory_mode} territories={row.territories} />,
    },
    {
      key: "submitted_by",
      header: t("catalogue.queue.submitted_by"),
      render: (row) => <span className="text-[13px] text-ink-muted">{row.submitted_by || "—"}</span>,
    },
    {
      key: "submitted_at",
      header: t("catalogue.queue.submitted_at"),
      render: (row) => (
        <span className="text-[13px] text-ink-muted">{formatWhen(row.submitted_at)}</span>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (row) => (
        <div className="flex justify-end gap-2">
          <Button
            size="sm"
            disabled={!canApprove}
            loading={change.isPending && pending?.id === row.id}
            onClick={() =>
              change.mutate({ id: row.id, to_status: "approved", comment: t("catalogue.queue.approved_note") })
            }
          >
            {t("catalogue.action.approve")}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!canApprove}
            onClick={() => {
              setPending(row);
              setComment("");
            }}
          >
            {t("catalogue.action.reject")}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title={t("admin.nav.publishing")} subtitle={t("catalogue.queue.subtitle")} />
      <div className="mt-6">
        <QueryState
          query={query}
          isEmpty={() => rows.length === 0}
          empty={{ title: t("catalogue.queue.empty_title"), message: t("catalogue.queue.empty_message") }}
        >
          {() => <DataTable columns={columns} rows={rows} />}
        </QueryState>
      </div>

      <Modal
        open={Boolean(pending)}
        onOpenChange={(open) => !open && setPending(null)}
        title={t("catalogue.queue.reject_title")}
        description={t("catalogue.queue.reject_body", { name: pending?.name ?? "" })}
        footer={
          <>
            <Button variant="ghost" onClick={() => setPending(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              loading={change.isPending}
              disabled={!comment.trim()}
              onClick={async () => {
                await change.mutateAsync({ id: pending.id, to_status: "draft", comment });
                setPending(null);
              }}
            >
              {t("catalogue.action.reject")}
            </Button>
          </>
        }
      >
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.queue.reject_comment")}</span>
          <Textarea rows={4} value={comment} onChange={(event) => setComment(event.target.value)} maxLength={1000} />
        </label>
      </Modal>
    </div>
  );
}

export default PublishingQueuePage;