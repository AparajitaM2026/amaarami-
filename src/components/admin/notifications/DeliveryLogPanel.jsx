import { useState } from "react";
import { Badge } from "@/components/ui/DsBadge";
import { DataTable } from "@/components/ui/DataTable";
import { FilterField } from "@/components/admin/FilterField";
import { Input, Select } from "@/components/ui/DsFields";
import { useDeliveryLog } from "@/hooks/useNotificationAdmin";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

/** Delivery log: every message this app produced, simulated or real. */
export function DeliveryLogPanel() {
  const query = useDeliveryLog();
  const [filters, setFilters] = useState({ channel: "", status: "", search: "" });
  const rows = query.data?.items ?? [];

  const visible = rows
    .filter((row) => (filters.channel ? row.channel === filters.channel : true))
    .filter((row) => (filters.status ? row.status === filters.status : true))
    .filter((row) =>
      filters.search
        ? [row.recipient, row.template_code, row.subject, row.reference_id]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(filters.search.toLowerCase()))
        : true,
    );

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-card border border-line bg-surface p-4 sm:grid-cols-3">
        <FilterField label={t("adminNotif.log.channel")}>
          <Select
            value={filters.channel}
            onValueChange={(next) => setFilters((current) => ({ ...current, channel: next }))}
            options={[
              { value: "", label: t("common.all") },
              { value: "email", label: t("adminNotif.template.email") },
              { value: "in_app", label: t("adminNotif.template.inapp") },
            ]}
          />
        </FilterField>
        <FilterField label={t("adminSupport.col.status")}>
          <Select
            value={filters.status}
            onValueChange={(next) => setFilters((current) => ({ ...current, status: next }))}
            options={[
              { value: "", label: t("common.all") },
              { value: "simulated", label: t("adminNotif.log.simulated") },
              { value: "sent", label: t("adminNotif.log.sent") },
              { value: "delivered", label: t("adminNotif.log.delivered") },
              { value: "failed", label: t("adminNotif.log.failed") },
            ]}
          />
        </FilterField>
        <FilterField label={t("common.search")}>
          <Input
            value={filters.search}
            placeholder={t("adminNotif.log.search")}
            onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
          />
        </FilterField>
      </div>

      <DataTable
        loading={query.isPending}
        error={query.isError ? query.error?.message : null}
        onRetry={query.refetch}
        rows={visible}
        emptyTitle={t("adminNotif.log.empty")}
        columns={[
          {
            key: "template_code",
            header: t("adminNotif.template.key"),
            render: (row) => <span className="font-mono text-[12px] text-ink">{row.template_code || "—"}</span>,
          },
          { key: "recipient", header: t("adminNotif.log.account"), render: (row) => row.recipient || "—" },
          {
            key: "channel",
            header: t("adminNotif.log.channel"),
            render: (row) => <Badge variant={row.channel === "in_app" ? "neutral" : "info"}>{row.channel}</Badge>,
          },
          {
            key: "status",
            header: t("adminSupport.col.status"),
            render: (row) => (
              <Badge variant={row.status === "failed" ? "danger" : row.is_simulated ? "info" : "success"}>
                {row.status}
              </Badge>
            ),
          },
          {
            key: "reference_id",
            header: t("adminNotif.log.reference"),
            render: (row) => <span className="font-mono text-[11px] text-ink-subtle">{row.reference_id || "—"}</span>,
          },
          {
            key: "created_at",
            header: t("adminSupport.col.updated"),
            render: (row) => formatLocal(row.created_at, { dateStyle: "medium", timeStyle: "short" }),
          },
        ]}
      />
    </div>
  );
}

export default DeliveryLogPanel;