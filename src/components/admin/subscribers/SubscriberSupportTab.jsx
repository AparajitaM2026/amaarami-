import { Link } from "@tanstack/react-router";
import { Badge } from "@/components/ui/DsBadge";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/States";
import { PRIORITY_VARIANT, STATUS_VARIANT, priorityLabel, statusLabel } from "@/components/admin/support/ticketMeta";
import { useAccountTickets } from "@/hooks/useSupport";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

/** The Support tab of a subscriber: every ticket that account has raised. */
export function SubscriberSupportTab({ accountId }) {
  const query = useAccountTickets(accountId);
  const rows = query.data?.items ?? [];
  const when = (value) => (value ? formatLocal(value, { dateStyle: "medium", timeStyle: "short" }) : "—");

  if (query.isError) {
    return <p className="text-sm text-danger">{query.error?.message}</p>;
  }
  if (!query.isPending && rows.length === 0) {
    return <EmptyState title={t("adminSupport.account_empty")} message={t("adminSupport.account_empty_body")} />;
  }

  return (
    <DataTable
      loading={query.isPending}
      rows={rows}
      columns={[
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
        { key: "subject", header: t("adminSupport.col.subject"), render: (row) => row.subject },
        {
          key: "status",
          header: t("adminSupport.col.status"),
          render: (row) => (
            <Badge variant={STATUS_VARIANT[row.status] ?? "neutral"}>{statusLabel(row.status)}</Badge>
          ),
        },
        {
          key: "priority",
          header: t("adminSupport.col.priority"),
          render: (row) => (
            <Badge variant={PRIORITY_VARIANT[row.priority] ?? "neutral"}>{priorityLabel(row.priority)}</Badge>
          ),
        },
        { key: "updated_at", header: t("adminSupport.col.updated"), render: (row) => when(row.updated_at) },
      ]}
    />
  );
}

export default SubscriberSupportTab;