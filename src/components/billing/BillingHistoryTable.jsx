import { Link } from "@tanstack/react-router";
import { Receipt } from "lucide-react";
import { Badge } from "@/components/ui/DsBadge";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { formatLocal } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { t } from "@/i18n";

const STATUS = {
  succeeded: { key: "billing.history.paid", variant: "success" },
  failed: { key: "billing.history.failed", variant: "danger" },
  pending: { key: "billing.history.pending", variant: "warning" },
};

/** "Basic · Monthly", "Refund" — the plan a row paid for, named. */
function description(row) {
  if (row.kind === "trial") {
    return {
      text: t("billing.history.trial_started", {
        date: row.trial_end
          ? formatLocal(row.trial_end, { dateStyle: "medium", timeStyle: null })
          : "—",
      }),
      muted: true,
    };
  }
  if (row.kind === "refund" || row.txn_type === "refund") {
    return { text: t("billing.history.refund"), muted: false };
  }
  if (row.kind === "change" && row.plan_name) {
    return {
      text: t("billing.history.upgrade_prorated", { plan: row.plan_name }),
      muted: false,
    };
  }
  if (row.plan_name) {
    const period = row.period ? t(`billing.period.${row.period}`) : "";
    return { text: [row.plan_name, period].filter(Boolean).join(" · "), muted: false };
  }
  return { text: t("billing.history.subscription"), muted: false };
}

/** The Billing tab's payment history with invoice links. */
export function BillingHistoryTable({ query }) {
  if (query.isPending) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-12 w-full rounded-field" />
        ))}
      </div>
    );
  }
  if (query.isError) return <ErrorState message={query.error?.message} onRetry={query.refetch} />;
  const items = query.data?.items ?? [];
  if (!items.length) {
    return <EmptyState icon={Receipt} title={t("billing.tab.history_empty")} />;
  }

  return (
    <div className="overflow-x-auto rounded-card border border-line">
      <table className="w-full min-w-[680px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line bg-surface-elevated text-start text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
            <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("billing.history.date")}</th>
            <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("billing.history.description")}</th>
            <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("billing.history.amount")}</th>
            <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("billing.history.status")}</th>
            <th scope="col" className="px-4 py-2.5 text-end font-medium">{t("billing.history.invoice")}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((row) => {
            const detail = description(row);
            const status =
              row.kind === "refund" || row.txn_type === "refund"
                ? { key: "billing.history.refunded", variant: "info" }
                : STATUS[row.status] ?? { key: "billing.history.pending", variant: "warning" };
            return (
              <tr key={row.id} className="border-b border-line/60 last:border-0">
                <td className="whitespace-nowrap px-4 py-3 text-ink-muted">
                  {formatLocal(row.occurred_at, { dateStyle: "medium", timeStyle: null })}
                </td>
                <td className="px-4 py-3 text-ink">
                  <span className="block max-w-[280px] truncate" title={detail.text}>
                    {detail.text}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-ink">
                  {row.kind === "trial" ? "—" : formatMoney(row.amount_minor, row.currency)}
                </td>
                <td className="px-4 py-3">
                  {row.kind === "trial" ? (
                    <span className="text-ink-subtle">—</span>
                  ) : (
                    <Badge variant={status.variant}>{t(status.key)}</Badge>
                  )}
                </td>
                <td className="px-4 py-3 text-end">
                  {row.kind !== "trial" && row.invoice_id ? (
                    <Link
                      to="/account/invoices/$invoiceId"
                      params={{ invoiceId: row.invoice_id }}
                      className="text-brand underline underline-offset-4 hover:text-brand-hover"
                    >
                      {t("billing.history.view")}
                    </Link>
                  ) : (
                    <span className="text-ink-subtle">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default BillingHistoryTable;