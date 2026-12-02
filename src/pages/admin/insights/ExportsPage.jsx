import { useState } from "react";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { Select } from "@/components/ui/DsFields";
import { DataTable } from "@/components/ui/DataTable";
import { useExports, useRunExport } from "@/hooks/useExports";
import { useAccess } from "@/hooks/useAccess";
import { useToast } from "@/components/ui/use-toast";
import { EXPORT_ENTITY } from "@/domain/enums";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const day = (value) => (value ? formatLocal(value, { dateStyle: "medium", timeStyle: "short" }) : "—");

/** /admin/insights/exports — run an export and see the audited history. */
export function ExportsPage() {
  const access = useAccess();
  const { toast } = useToast();
  const canExport = access.can("exports", "export");
  const [entity, setEntity] = useState("subscribers");
  const query = useExports();
  const run = useRunExport();

  const rows = query.data?.items ?? [];

  const runExport = async (entity_name, filters = {}) => {
    const result = await run.mutateAsync({ entity_name, filters });
    toast({ title: t("exportCenter.done", { count: result.row_count }) });
  };

  const columns = [
    { key: "requester_email", header: t("exportCenter.requester"), render: (row) => row.requester_email || row.requested_by },
    { key: "entity_name", header: t("exportCenter.entity"), render: (row) => t(`exportCenter.entity_name.${row.entity_name}`) },
    { key: "row_count", header: t("exportCenter.rows"), render: (row) => row.row_count },
    {
      key: "status",
      header: t("exportCenter.status"),
      render: (row) => (
        <Badge variant={row.status === "completed" ? "success" : row.status === "failed" ? "danger" : "warning"}>
          {t(`exportCenter.status_name.${row.status}`)}
        </Badge>
      ),
    },
    { key: "created_date", header: t("exportCenter.date"), render: (row) => day(row.created_date) },
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (row) => (
        <Button
          size="sm"
          variant="ghost"
          disabled={!canExport}
          loading={run.isPending}
          onClick={() => runExport(row.entity_name, row.filters ?? {})}
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          {t("exportCenter.redownload")}
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={t("exportCenter.title")}
        subtitle={t("exportCenter.subtitle")}
        actions={
          <div className="flex items-end gap-2">
            <div className="w-52">
              <Select
                value={entity}
                onValueChange={setEntity}
                options={EXPORT_ENTITY.map((value) => ({
                  value,
                  label: t(`exportCenter.entity_name.${value}`),
                }))}
              />
            </div>
            <Button size="sm" loading={run.isPending} disabled={!canExport} onClick={() => runExport(entity)}>
              <Download className="h-4 w-4" aria-hidden="true" />
              {t("exportCenter.new")}
            </Button>
          </div>
        }
      />

      <p className="mt-4 text-[12px] text-ink-muted">{t("exportCenter.note")}</p>

      <div className="mt-4">
        <DataTable
          columns={columns}
          rows={rows}
          loading={query.isPending}
          error={query.isError ? query.error?.message : null}
          onRetry={query.refetch}
          emptyTitle={t("exportCenter.empty")}
          emptyMessage={t("exportCenter.empty_body")}
        />
      </div>
    </div>
  );
}

export default ExportsPage;