import { useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { DataTable } from "@/components/ui/DataTable";
import { Input } from "@/components/ui/DsFields";
import { PageHeader } from "@/components/ui/PageHeader";
import { QueryState } from "@/components/ui/QueryState";
import { FilterField } from "@/components/admin/FilterField";
import { AuditDrawer } from "@/components/admin/audit/AuditDrawer";
import { useAuditLog } from "@/hooks/useAuditLog";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const EMPTY = { actor_user_id: "", entity_type: "", action: "", from: "", to: "" };

function toFilters(draft) {
  return {
    actor_user_id: draft.actor_user_id || undefined,
    entity_type: draft.entity_type || undefined,
    action: draft.action || undefined,
    from: draft.from ? `${draft.from}T00:00:00.000Z` : undefined,
    to: draft.to ? `${draft.to}T23:59:59.999Z` : undefined,
  };
}

export function AuditLogPage() {
  const [draft, setDraft] = useState(EMPTY);
  const [filters, setFilters] = useState(toFilters(EMPTY));
  const [selected, setSelected] = useState(null);
  const query = useAuditLog(filters);

  const columns = [
    {
      key: "occurred_at",
      header: t("admin.audit_page.occurred"),
      render: (row) => (
        <span className="whitespace-nowrap text-[12px] text-ink-muted">
          {formatLocal(row.occurred_at)}
        </span>
      ),
    },
    {
      key: "action",
      header: t("admin.audit_page.action"),
      render: (row) => <span className="font-mono text-[13px]">{row.action}</span>,
    },
    {
      key: "entity_type",
      header: t("admin.audit_page.entity"),
      render: (row) => (
        <span className="text-[13px]">
          {row.entity_type || "—"}
          {row.entity_id ? <span className="text-ink-subtle"> · {row.entity_id.slice(-6)}</span> : null}
        </span>
      ),
    },
    {
      key: "actor_user_id",
      header: t("admin.audit_page.actor"),
      render: (row) => (
        <span className="block max-w-[180px] truncate font-mono text-[12px] text-ink-muted">
          {row.actor_user_id || "—"}
        </span>
      ),
    },
    {
      key: "actor_role",
      header: t("admin.audit_page.role"),
      render: (row) => <span className="text-[13px]">{row.actor_role || "—"}</span>,
    },
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (row) => (
        <Button variant="ghost" size="sm" onClick={() => setSelected(row)}>
          {t("common.view")}
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title={t("admin.nav.audit_log")} subtitle={t("admin.audit_page.subtitle")} />

      <form
        className="mt-6 flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setFilters(toFilters(draft));
        }}
      >
        <FilterField label={t("admin.audit_page.actor")} className="w-52 space-y-1">
          <Input
            value={draft.actor_user_id}
            placeholder={t("admin.audit_page.actor_placeholder")}
            onChange={(event) => setDraft({ ...draft, actor_user_id: event.target.value })}
          />
        </FilterField>
        <FilterField label={t("admin.audit_page.entity")} className="w-44 space-y-1">
          <Input
            value={draft.entity_type}
            placeholder="SystemSetting"
            onChange={(event) => setDraft({ ...draft, entity_type: event.target.value })}
          />
        </FilterField>
        <FilterField label={t("admin.audit_page.action")} className="w-44 space-y-1">
          <Input
            value={draft.action}
            placeholder="setting.update"
            onChange={(event) => setDraft({ ...draft, action: event.target.value })}
          />
        </FilterField>
        <FilterField label={t("admin.filters.from")} className="w-40 space-y-1">
          <Input
            type="date"
            value={draft.from}
            onChange={(event) => setDraft({ ...draft, from: event.target.value })}
          />
        </FilterField>
        <FilterField label={t("admin.filters.to")} className="w-40 space-y-1">
          <Input
            type="date"
            value={draft.to}
            onChange={(event) => setDraft({ ...draft, to: event.target.value })}
          />
        </FilterField>
        <Button size="sm" type="submit">
          {t("admin.filters.apply")}
        </Button>
        <Button
          size="sm"
          type="button"
          variant="ghost"
          onClick={() => {
            setDraft(EMPTY);
            setFilters(toFilters(EMPTY));
          }}
        >
          {t("admin.filters.clear")}
        </Button>
      </form>

      <div className="mt-4">
        <QueryState
          query={query}
          isEmpty={(rows) => rows.length === 0}
          empty={{
            title: t("admin.audit_page.empty_title"),
            message: t("admin.audit_page.empty_message"),
          }}
        >
          {(data) => <DataTable columns={columns} rows={data.items} />}
        </QueryState>
      </div>

      <AuditDrawer
        entry={selected}
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      />
    </div>
  );
}

export default AuditLogPage;