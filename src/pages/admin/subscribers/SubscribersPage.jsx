import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Download, LogOut, UserX } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { DataTable } from "@/components/ui/DataTable";
import { SubscriberFilters } from "@/components/admin/subscribers/SubscriberFilters";
import { AccountActionDialog } from "@/components/admin/subscribers/AccountActionDialog";
import { useAdminSubscribers } from "@/hooks/useAdminSubscribers";
import { useAdminPlans } from "@/hooks/useMonetisationAdmin";
import { useAdminMarkets } from "@/hooks/useAdminMarkets";
import { useRunExport } from "@/hooks/useExports";
import { useAccess } from "@/hooks/useAccess";
import { subscriberAdminService } from "@/services/subscriberAdminService";
import { useToast } from "@/components/ui/use-toast";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const day = (value) => (value ? formatLocal(value, { dateStyle: "medium", timeStyle: null }) : "—");

/** /admin/subscribers/subscribers — masked table, filters, bulk actions. */
export function SubscribersPage() {
  const access = useAccess();
  // Suspension is approval-level: editing a subscriber does not grant it.
  const canApprove = access.can("subscribers", "approve");
  const { toast } = useToast();
  const [filters, setFilters] = useState({ page: 1, page_size: 25 });
  const [selected, setSelected] = useState([]);
  const [dialog, setDialog] = useState({ open: false, action: "suspend", ids: [] });
  const [bulkBusy, setBulkBusy] = useState(false);

  const query = useAdminSubscribers(filters);
  const plans = useAdminPlans();
  const markets = useAdminMarkets();
  const runExport = useRunExport();

  const rows = query.data?.items ?? [];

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
    { key: "market_code", header: t("subscribers.col.market"), render: (row) => row.market_code || "—" },
    { key: "plan_name", header: t("subscribers.col.plan"), render: (row) => row.plan_name || "—" },
    {
      key: "subscription_status",
      header: t("subscribers.col.status"),
      render: (row) =>
        row.subscription_status === "none" ? (
          <Badge variant="neutral">{t("billing.status.none")}</Badge>
        ) : (
          <Badge variant={["active", "trialing"].includes(row.subscription_status) ? "success" : "warning"}>
            {t(`billing.status.${row.subscription_status}`)}
          </Badge>
        ),
    },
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
          plans={plans.data?.items ?? plans.data?.plans ?? []}
          markets={markets.data?.items ?? []}
        />
      </div>

      {query.data?.masked ? (
        <p className="mt-4 rounded-field border border-line bg-surface-elevated px-3 py-2 text-[12px] text-ink-muted">
          {t("subscribers.masked_note")}
        </p>
      ) : null}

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

      {query.data?.total > rows.length ? (
        <div className="mt-4 flex items-center justify-between text-sm text-ink-muted">
          <span>{t("common.showing_of", { shown: rows.length, total: query.data.total })}</span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setFilters((current) => ({ ...current, page: Number(current.page ?? 1) + 1 }))}
          >
            <LogOut className="h-4 w-4 rotate-180" aria-hidden="true" />
            {t("common.load_more")}
          </Button>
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