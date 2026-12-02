import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { Badge, DevBadge } from "@/components/ui/DsBadge";
import { Button } from "@/components/ui/DsButton";
import { DataTable } from "@/components/ui/DataTable";
import { Input, Select } from "@/components/ui/DsFields";
import { PageHeader } from "@/components/ui/PageHeader";
import { QueryState } from "@/components/ui/QueryState";
import { FilterField } from "@/components/admin/FilterField";
import { IntegrationEventDrawer } from "@/components/admin/integrations/IntegrationEventDrawer";
import { STATUS_VARIANTS } from "@/components/admin/integrations/statusVariants";
import { useAccess } from "@/hooks/useAccess";
import { useEnvironment } from "@/hooks/useEnvironment";
import { useIntegrationEvents } from "@/hooks/useIntegrationEvents";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { integrationService } from "@/services/integrationService";
import { formatLocal } from "@/domain/dates";
import { CAPABILITY, INTEGRATION_PROCESSING_STATUS } from "@/domain/enums";
import { t } from "@/i18n";

const EMPTY = { provider: "", capability: "", processing_status: "", from: "", to: "" };

function toFilters(draft) {
  return {
    provider: draft.provider || undefined,
    capability: draft.capability || undefined,
    processing_status: draft.processing_status || undefined,
    from: draft.from ? `${draft.from}T00:00:00.000Z` : undefined,
    to: draft.to ? `${draft.to}T23:59:59.999Z` : undefined,
  };
}

export function IntegrationEventsPage() {
  const [draft, setDraft] = useState(EMPTY);
  const [filters, setFilters] = useState(toFilters(EMPTY));
  const [selected, setSelected] = useState(null);
  const { isProduction } = useEnvironment();
  const access = useAccess();
  const query = useIntegrationEvents(filters);
  const canEmit = !isProduction && access.can("integration_events", "create");

  const emit = useServiceMutation(integrationService.emitTestEvent, {
    successMessageKey: "admin.integration_page.emitted",
    invalidateKeys: [["admin", "integration-events"]],
  });

  const columns = [
    {
      key: "created_date",
      header: t("admin.integration_page.received"),
      render: (row) => (
        <span className="whitespace-nowrap text-[12px] text-ink-muted">
          {formatLocal(row.created_date)}
        </span>
      ),
    },
    {
      key: "provider",
      header: t("admin.integration_page.provider"),
      render: (row) => <span className="font-mono text-[13px]">{row.provider}</span>,
    },
    {
      key: "event_type",
      header: t("admin.integration_page.event_type"),
      render: (row) => <span className="text-[13px]">{row.event_type}</span>,
    },
    {
      key: "external_id",
      header: t("admin.integration_page.external_id"),
      render: (row) => (
        <span title={row.external_id} className="block max-w-[200px] truncate font-mono text-[12px] text-ink-muted">
          {row.external_id}
        </span>
      ),
    },
    {
      key: "signature",
      header: t("admin.integration_page.signature"),
      render: (row) =>
        row.is_signature_valid ? (
          <Badge variant="success">{t("admin.integration_page.valid")}</Badge>
        ) : (
          <Badge variant="danger">{t("admin.integration_page.invalid")}</Badge>
        ),
    },
    {
      key: "processing_status",
      header: t("admin.integration_page.status"),
      render: (row) => (
        <Badge variant={STATUS_VARIANTS[row.processing_status] ?? "neutral"}>
          {row.processing_status}
        </Badge>
      ),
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
      <PageHeader
        title={t("admin.nav.integration_events")}
        subtitle={t("admin.integration_page.subtitle")}
        actions={
          canEmit ? (
            <>
              <DevBadge />
              <Button size="sm" loading={emit.isPending} onClick={() => emit.mutate()}>
                <FlaskConical className="h-4 w-4" aria-hidden="true" />
                {t("admin.integration_page.emit")}
              </Button>
            </>
          ) : null
        }
      />

      <form
        className="mt-6 flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setFilters(toFilters(draft));
        }}
      >
        <FilterField label={t("admin.integration_page.provider")} className="w-40 space-y-1">
          <Input
            value={draft.provider}
            placeholder="simulator"
            onChange={(event) => setDraft({ ...draft, provider: event.target.value })}
          />
        </FilterField>
        <FilterField label={t("admin.integration_page.capability")} className="w-48 space-y-1">
          <Select
            value={draft.capability}
            onValueChange={(value) => setDraft({ ...draft, capability: value })}
            options={CAPABILITY.map((value) => ({ value, label: value }))}
            placeholder={t("admin.filters.any")}
          />
        </FilterField>
        <FilterField label={t("admin.integration_page.status")} className="w-48 space-y-1">
          <Select
            value={draft.processing_status}
            onValueChange={(value) => setDraft({ ...draft, processing_status: value })}
            options={INTEGRATION_PROCESSING_STATUS.map((value) => ({ value, label: value }))}
            placeholder={t("admin.filters.any")}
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
            title: t("admin.integration_page.empty_title"),
            message: t("admin.integration_page.empty_message"),
          }}
        >
          {(data) => <DataTable columns={columns} rows={data.items} />}
        </QueryState>
      </div>

      <IntegrationEventDrawer
        event={selected}
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      />
    </div>
  );
}

export default IntegrationEventsPage;