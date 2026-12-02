import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Filter } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { DataTable } from "@/components/ui/DataTable";
import { Drawer } from "@/components/ui/DsDrawer";
import { SupportKpis } from "@/components/admin/support/SupportKpis";
import { TicketFilters } from "@/components/admin/support/TicketFilters";
import {
  DEFAULT_STATUS_FILTER,
  PRIORITY_VARIANT,
  STATUS_VARIANT,
  categoryLabel,
  priorityLabel,
  statusLabel,
} from "@/components/admin/support/ticketMeta";
import { useAdminTickets } from "@/hooks/useSupport";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const moment = (value) => (value ? formatLocal(value, { dateStyle: "medium", timeStyle: "short" }) : "—");

/** /admin/subscribers/support-tickets — the staff inbox. */
export function SupportTicketsPage() {
  const [filters, setFilters] = useState({
    status: [...DEFAULT_STATUS_FILTER],
    category: "",
    priority: "",
    assignee: "",
    overdue_only: false,
    search: "",
    page: 1,
    page_size: 25,
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const wide = useMediaQuery("(min-width: 640px)");
  const query = useAdminTickets(filters);

  const rows = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const assignees = query.data?.assignees ?? [];
  const patch = (next) => setFilters((current) => ({ ...current, ...next }));

  const columns = [
    {
      key: "ticket_number",
      header: t("adminSupport.col.number"),
      render: (row) => (
        <Link
          to="/admin/subscribers/support-tickets/$ticketId"
          params={{ ticketId: row.id }}
          className="font-mono text-[12px] text-brand underline underline-offset-4"
        >
          {row.ticket_number}
        </Link>
      ),
    },
    {
      key: "subject",
      header: t("adminSupport.col.subject"),
      render: (row) => (
        <Link
          to="/admin/subscribers/support-tickets/$ticketId"
          params={{ ticketId: row.id }}
          className="text-ink hover:text-brand"
        >
          {row.subject}
        </Link>
      ),
    },
    {
      key: "customer",
      header: t("adminSupport.col.customer"),
      render: (row) => (
        <span className="text-ink-muted">{row.contact_name || row.contact_email || "—"}</span>
      ),
    },
    {
      key: "category",
      header: t("adminSupport.col.category"),
      render: (row) => <span className="text-ink-muted">{categoryLabel(row.category)}</span>,
    },
    {
      key: "priority",
      header: t("adminSupport.col.priority"),
      render: (row) => (
        <Badge variant={PRIORITY_VARIANT[row.priority] ?? "neutral"}>{priorityLabel(row.priority)}</Badge>
      ),
    },
    {
      key: "status",
      header: t("adminSupport.col.status"),
      render: (row) => (
        <Badge variant={STATUS_VARIANT[row.status] ?? "neutral"}>{statusLabel(row.status)}</Badge>
      ),
    },
    {
      key: "assignee_name",
      header: t("adminSupport.col.assignee"),
      render: (row) => <span className="text-ink-muted">{row.assignee_name || t("adminSupport.filter.unassigned")}</span>,
    },
    {
      key: "sla_due_at",
      header: t("adminSupport.col.sla"),
      render: (row) => (
        <span className={row.overdue ? "font-medium text-danger" : "text-ink-muted"}>
          {moment(row.sla_due_at)}
        </span>
      ),
    },
    {
      key: "updated_at",
      header: t("adminSupport.col.updated"),
      render: (row) => <span className="text-ink-muted">{moment(row.updated_at)}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("adminSupport.title")}
        subtitle={t("adminSupport.subtitle")}
        actions={
          !wide ? (
            <Button size="sm" variant="secondary" onClick={() => setDrawerOpen(true)}>
              <Filter className="h-4 w-4" aria-hidden="true" />
              {t("adminSupport.filter.open_filters")}
            </Button>
          ) : null
        }
      />

      <SupportKpis kpis={query.data?.kpis} loading={query.isPending} />

      {wide ? (
        <div className="rounded-card border border-line bg-surface p-4">
          <TicketFilters value={filters} onChange={patch} assignees={assignees} />
        </div>
      ) : null}

      <DataTable
        columns={columns}
        rows={rows}
        loading={query.isPending}
        error={query.isError ? query.error?.message : null}
        onRetry={query.refetch}
        emptyTitle={t("adminSupport.empty_title")}
        emptyMessage={t("adminSupport.empty_body")}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-ink-muted">
        <span>{t("adminSupport.showing", { count: rows.length, total })}</span>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={filters.page <= 1 || query.isFetching}
            onClick={() => patch({ page: filters.page - 1 })}
          >
            {t("common.previous")}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={filters.page * filters.page_size >= total || query.isFetching}
            onClick={() => patch({ page: filters.page + 1 })}
          >
            {t("common.next")}
          </Button>
        </div>
      </div>

      <Drawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title={t("adminSupport.filter.title")}
        footer={
          <Button className="w-full" onClick={() => setDrawerOpen(false)}>
            {t("adminSupport.filter.apply")}
          </Button>
        }
      >
        <TicketFilters value={filters} onChange={patch} assignees={assignees} />
      </Drawer>
    </div>
  );
}

export default SupportTicketsPage;