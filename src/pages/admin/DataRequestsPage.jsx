import { useState } from "react";
import { FileSearch } from "lucide-react";
import { Badge } from "@/components/ui/DsBadge";
import { Button } from "@/components/ui/DsButton";
import { DataTable } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { QueryState } from "@/components/ui/QueryState";
import { Select } from "@/components/ui/DsFields";
import { DataRequestModal } from "@/components/admin/dataRequests/DataRequestModal";
import { useAccess } from "@/hooks/useAccess";
import { useAdminDataRequests } from "@/hooks/useDataRequests";
import { DATA_REQUEST_STATUS } from "@/domain/enums";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const STATUS_VARIANT = {
  open: "info",
  in_progress: "warning",
  completed: "success",
  rejected: "danger",
};

export function DataRequestsPage() {
  const access = useAccess();
  const canEdit = access.can("data_requests", "edit");
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState(null);
  const query = useAdminDataRequests(status);

  const columns = [
    {
      key: "request_type",
      header: t("admin.data_requests_page.type"),
      render: (row) => <span className="text-sm">{t(`account.privacy.types.${row.request_type}`)}</span>,
    },
    {
      key: "user_email",
      header: t("admin.data_requests_page.user"),
      render: (row) => (
        <span className="text-sm">
          {row.user_name ? `${row.user_name} · ` : ""}
          {row.user_email || "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: t("admin.data_requests_page.status"),
      render: (row) => (
        <Badge variant={STATUS_VARIANT[row.status] ?? "neutral"}>
          {t(`account.privacy.status.${row.status}`)}
        </Badge>
      ),
    },
    {
      key: "created_date",
      header: t("admin.data_requests_page.created"),
      render: (row) => (
        <span className="whitespace-nowrap text-[12px] text-ink-muted">
          {formatLocal(row.created_date)}
        </span>
      ),
    },
    {
      key: "due_at",
      header: t("admin.data_requests_page.due"),
      render: (row) => (
        <span className="whitespace-nowrap text-[12px] text-ink-muted">{formatLocal(row.due_at)}</span>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (row) =>
        canEdit ? (
          <Button variant="ghost" size="sm" onClick={() => setEditing(row)}>
            {t("common.edit")}
          </Button>
        ) : null,
    },
  ];

  return (
    <div>
      <PageHeader
        title={t("admin.nav.data_requests")}
        subtitle={t("admin.data_requests_page.subtitle")}
        actions={
          <Select
            value={status || "all"}
            onValueChange={(value) => setStatus(value === "all" ? "" : value)}
            options={[
              { value: "all", label: t("admin.data_requests_page.all") },
              ...DATA_REQUEST_STATUS.map((value) => ({
                value,
                label: t(`account.privacy.status.${value}`),
              })),
            ]}
            className="w-44"
          />
        }
      />

      <div className="mt-6">
        <QueryState
          query={query}
          isEmpty={(rows) => rows.length === 0}
          empty={{
            icon: FileSearch,
            title: t("admin.data_requests_page.empty_title"),
            message: t("admin.data_requests_page.empty_message"),
          }}
        >
          {(data) => <DataTable columns={columns} rows={data.items} />}
        </QueryState>
      </div>

      <DataRequestModal
        request={editing}
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      />
    </div>
  );
}

export default DataRequestsPage;