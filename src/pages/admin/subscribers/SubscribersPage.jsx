import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Download, UserX } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { DataTable } from "@/components/ui/DataTable";
import { SubscriberFilters } from "@/components/admin/subscribers/SubscriberFilters";
import { AccountActionDialog } from "@/components/admin/subscribers/AccountActionDialog";
import { useAdminSubscribers } from "@/hooks/useAdminSubscribers";
import { useRunExport } from "@/hooks/useExports";
import { useAccess } from "@/hooks/useAccess";
import { subscriberAdminService } from "@/services/subscriberAdminService";
import { useToast } from "@/components/ui/use-toast";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const PAGE_SIZE = 25;

const day = (value) => (value ? formatLocal(value, { dateStyle: "medium", timeStyle: null }) : "—");

/** /admin/subscribers/subscribers — everyone who registered, with filters and bulk actions. */
export function SubscribersPage() {
  const access = useAccess();
  // Suspension is approval-level: editing a subscriber does not grant it.
  const canApprove = access.can("subscribers", "approve");
  const { toast } = useToast();
  const [filters, setFilters] = useState({ page: 1, page_size: PAGE_SIZE });
  const [selected, setSelected] = useState([]);
  const [dialog, setDialog] = useState({ open: false, action: "suspend", ids: [] });
  const [bulkBusy, setBulkBusy] = useState(false);

  const query = useAdminSubscribers(filters);
  const runExport = useRunExport();

  const rows = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const turnPage = (step) => setFilters((current) => ({ ...current, page: current.page + step }));

  const columns = [
    {
      key: "name",
      header: t("subscribers.col.name"),
      render: (row) => (
        <Link
          to="/admin/subscribers/subscribers/$accountId"
          params={{ accountId: row.account_id }}
          className="text-brand underline underline-offset-4"
        >
          {row.name || row.email || row.account_id}
        </Link>
      ),
    },
    { key: "email", header: t("subscribers.col.email"), render: (row) => row.email || "—" },
    { key: "country", header: t("subscribers.col.country"), render: (row) => row.country || "—" },
    {
      key: "account_status",
      header: t("subscribers.col.account"),
      render: (row) =>
        row.account_status === "suspended" ? (
          <Badge variant="danger">{t("subscribers.account.suspended")}</Badge>
        ) : (
          <Badge variant="neutral">{t(`subscribers.account.${row.account_status}`)}</Badge>
        ),
    },
    { key: "created_date", header: t("subscribers.col.created"), render: (row) => day(row.created_date) },
    { key: "last_sign_in", header: t("subscribers.col.last_sign_in"), render: (row) => day(row.last_sign_in) },
  ];

  const exportRows = async () => {
    await runExport.mutateAsync({
      entity_name: "subscribers",
      filters: { ...(filters ?? {}), account_ids: selected, page: undefined, page_size: undefined },
    });
    toast({ title: t("subscribers.exported", { count: selected.length }) });
  };

  const runBulkSuspend = async (reason) => {
    setBulkBusy(true);
    try {
      for (const accountId of dialog.ids) {
        await subscriberAdminService.act({ account_id: accountId, action: "suspend", reason });
      }
      setDialog({ open: false, action: "suspend", ids: [] });
      setSelected([]);
      await query.refetch();
      toast({ title: t("subscribers.action.done", { count: dialog.ids.length }) });
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title={t("subscribers.title")} subtitle={t("subscribers.subtitle")} />

      <div className="mt-5">
        <SubscriberFilters
          filters={filters}
          onChange={setFilters}
        />
      </div>

      {selected.length ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-field border border-line bg-surface p-3">
          <span className="text-sm text-ink">{t("subscribers.selected", { count: selected.length })}</span>
          <Button size="sm" variant="secondary" loading={runExport.isPending} onClick={exportRows}>
            <Download className="h-4 w-4" aria-hidden="true" />
            {t("subscribers.export_selected")}
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={!canApprove}
            onClick={() => setDialog({ open: true, action: "suspend", ids: selected })}
          >
            <UserX className="h-4 w-4" aria-hidden="true" />
            {t("subscribers.suspend_selected")}
          </Button>
        </div>
      ) : null}

      <div className="mt-4">
        <DataTable
          columns={columns}
          rows={rows}
          loading={query.isPending}
          error={query.isError ? query.error?.message : null}
          onRetry={query.refetch}
          emptyTitle={t("subscribers.empty")}
          emptyMessage={t("subscribers.empty_body")}
          selectable
          selectedIds={selected}
          onSelectionChange={setSelected}
        />
      </div>

      {total > PAGE_SIZE ? (
        <div className="mt-4 flex items-center justify-between text-sm text-ink-muted">
          <span>{t("common.showing_of", { shown: rows.length, total })}</span>
          <span className="flex items-center gap-2">
            <Button size="sm" variant="ghost" disabled={filters.page <= 1} onClick={() => turnPage(-1)}>
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              {t("common.previous")}
            </Button>
            <span className="tabular-nums">
              {filters.page} / {lastPage}
            </span>
            <Button size="sm" variant="ghost" disabled={filters.page >= lastPage} onClick={() => turnPage(1)}>
              {t("common.next")}
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </span>
        </div>
      ) : null}

      <AccountActionDialog
        open={dialog.open}
        onOpenChange={(open) => setDialog((current) => ({ ...current, open }))}
        action={dialog.action}
        count={dialog.ids.length}
        busy={bulkBusy}
        onConfirm={runBulkSuspend}
      />
    </div>
  );
}

export default SubscribersPage;