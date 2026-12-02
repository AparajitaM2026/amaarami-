import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { StatusBadge } from "@/components/billing/StatusBadge";
import { formatLocal } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { t } from "@/i18n";

const day = (value) => (value ? formatLocal(value, { dateStyle: "medium", timeStyle: null }) : "—");

/** Subscription, its events and the audited admin actions. */
export function SubscriptionPanel({ data, canEdit, onAction, busy }) {
  const subscription = data.subscription;
  if (!subscription) {
    return <p className="text-ink-muted">{t("subscribers.detail.no_subscription")}</p>;
  }
  return (
    <div className="space-y-4">
      <dl className="grid gap-3 sm:grid-cols-2">
        <div>
          <dt className="text-ink-muted">{t("subscribers.col.plan")}</dt>
          <dd className="text-ink">{subscription.plan?.name ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-ink-muted">{t("subscribers.col.status")}</dt>
          <dd className="mt-0.5">
            <StatusBadge status={subscription.status} />
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">{t("subscribers.detail.period")}</dt>
          <dd className="text-ink">
            {day(subscription.current_period_start)} → {day(subscription.current_period_end)}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">{t("subscribers.detail.price")}</dt>
          <dd className="text-ink">
            {subscription.price
              ? `${formatMoney(subscription.price.amount_minor, subscription.price.currency)} · ${t(
                  `billing.period.${subscription.price.period}`,
                )}`
              : "—"}
          </dd>
        </div>
      </dl>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" disabled={!canEdit} onClick={() => onAction("cancel")}>
          {t("subscribers.detail.cancel")}
        </Button>
        <Button size="sm" variant="secondary" disabled={!canEdit} onClick={() => onAction("extend")}>
          {t("subscribers.detail.extend")}
        </Button>
        <Button size="sm" variant="secondary" disabled={!canEdit} onClick={() => onAction("grant")}>
          {t("subscribers.detail.grant")}
        </Button>
      </div>

      <div>
        <h3 className="text-[13px] font-medium uppercase tracking-[0.06em] text-ink-subtle">
          {t("subscribers.detail.events")}
        </h3>
        <ul className="mt-2 divide-y divide-line/60">
          {(subscription.events ?? []).map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-3 py-2">
              <span className="text-ink">{row.event_type}</span>
              <span className="text-[12px] text-ink-muted">
                {row.source} · {day(row.created_date)}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {busy ? <p className="text-[12px] text-ink-muted">{t("common.working")}</p> : null}
    </div>
  );
}

/** Transactions and invoices, with the refund action. */
export function PaymentsPanel({ data, canRefund }) {
  const rows = data.payments?.transactions ?? [];

  if (!rows.length) return <p className="text-ink-muted">{t("subscribers.detail.no_payments")}</p>;

  return (
    <div className="space-y-3">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
            <th scope="col" className="py-2 text-start font-medium">{t("subscribers.detail.date")}</th>
            <th scope="col" className="py-2 text-start font-medium">{t("subscribers.detail.type")}</th>
            <th scope="col" className="py-2 text-end font-medium">{t("subscribers.detail.amount")}</th>
            <th scope="col" className="py-2 text-start font-medium">{t("subscribers.col.status")}</th>
            <th scope="col" className="py-2 text-end font-medium">{t("subscribers.detail.invoice")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-line/60 last:border-0">
              <td className="py-2.5 text-ink-muted">{day(row.occurred_at)}</td>
              <td className="py-2.5 text-ink">{t(`monetisation.txn_${row.txn_type}`)}</td>
              <td className="py-2.5 text-end text-ink">
                {formatMoney(row.amount_minor, row.currency)}
                {row.refunded_minor > 0 ? (
                  <span className="ms-2 text-[12px] text-warning">
                    {t("subscribers.detail.refunded", {
                      amount: formatMoney(row.refunded_minor, row.currency),
                    })}
                  </span>
                ) : null}
              </td>
              <td className="py-2.5">
                <Badge variant={row.status === "succeeded" ? "success" : row.status === "failed" ? "danger" : "warning"}>
                  {t(`monetisation.txn_status.${row.status}`)}
                </Badge>
              </td>
              <td className="py-2.5 text-end">
                {row.invoice_id ? (
                  <Link
                    to="/admin/monetisation/invoices"
                    className="text-brand underline underline-offset-4"
                  >
                    {row.invoice_no}
                  </Link>
                ) : (
                  <span className="text-ink-subtle">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {canRefund ? (
        <div className="rounded-field border border-line bg-surface p-3">
          <p className="text-[12px] text-ink-muted">{t("subscribers.detail.refund_hint")}</p>
          <Link
            to="/admin/monetisation/refunds"
            className="mt-2 inline-flex h-9 items-center rounded-field border border-line px-3 text-sm text-ink transition-colors hover:bg-white/10"
          >
            {t("subscribers.detail.request_refund")}
          </Link>
        </div>
      ) : null}
    </div>
  );
}

export default SubscriptionPanel;