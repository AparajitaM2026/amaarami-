import { useQuery } from "@tanstack/react-query";
import { Drawer } from "@/components/ui/DsDrawer";
import { Badge } from "@/components/ui/DsBadge";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { ErrorState } from "@/components/ui/States";
import { monetisationService } from "@/services/monetisationService";
import { formatLocal } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { t } from "@/i18n";

/** Admin invoice viewer: company, customer, amounts and tax breakdown. */
export function InvoiceDetailDrawer({ invoiceId, open, onOpenChange }) {
  const query = useQuery({
    queryKey: ["admin", "billing", "invoices", "detail", invoiceId],
    queryFn: () => monetisationService.getInvoice(invoiceId),
    enabled: open && Boolean(invoiceId),
  });

  const data = query.data;
  const invoice = data?.invoice;
  const billing = data?.billing;

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={invoice?.invoice_no ?? t("monetisation.invoice_title")}
      description={
        invoice
          ? `${invoice.is_credit_note ? t("monetisation.credit_note") : t("monetisation.invoice_title")} · ${formatLocal(
              invoice.issued_at,
              { dateStyle: "medium", timeStyle: null },
            )}`
          : undefined
      }
    >
      {query.isPending ? (
        <Skeleton className="h-56 w-full rounded-card" />
      ) : query.isError ? (
        <ErrorState message={query.error?.message} onRetry={query.refetch} />
      ) : (
        <div className="space-y-5">
          <section>
            <p className="text-[12px] uppercase tracking-[0.08em] text-ink-subtle">
              {t("monetisation.billing_company")}
            </p>
            <p className="mt-1 text-sm text-ink">{billing?.legal_name || "—"}</p>
            {billing?.address ? <p className="text-sm text-ink-muted">{billing.address}</p> : null}
            {billing?.tax_id ? <p className="text-sm text-ink-muted">Tax ID {billing.tax_id}</p> : null}
          </section>

          <section>
            <p className="text-[12px] uppercase tracking-[0.08em] text-ink-subtle">
              {t("monetisation.customer")}
            </p>
            <p className="mt-1 text-sm text-ink">{invoice.customer_name || "—"}</p>
            <p className="text-sm text-ink-muted">{invoice.customer_email}</p>
            {invoice.customer_country ? (
              <p className="text-sm text-ink-muted">{invoice.customer_country}</p>
            ) : null}
          </section>

          <section className="rounded-card border border-line">
            <div className="border-b border-line px-4 py-3 text-sm text-ink">{invoice.line_description}</div>
            <dl className="space-y-2 px-4 py-3 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-ink-muted">Subtotal</dt>
                <dd className="text-ink">{formatMoney(invoice.subtotal_minor, invoice.currency)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-ink-muted">
                  {t("monetisation.tax")}
                  {invoice.tax_breakdown?.tax_name ? ` · ${invoice.tax_breakdown.tax_name}` : ""}
                </dt>
                <dd className="text-ink">{formatMoney(invoice.tax_minor, invoice.currency)}</dd>
              </div>
              <div className="flex items-center justify-between border-t border-line pt-2">
                <dt className="font-medium text-ink">{t("monetisation.total")}</dt>
                <dd className="font-medium text-ink">
                  {formatMoney(invoice.total_minor, invoice.currency)}
                </dd>
              </div>
            </dl>
          </section>

          {invoice.is_simulated ? <Badge variant="warning">{t("monetisation.simulated")}</Badge> : null}
        </div>
      )}
    </Drawer>
  );
}

export default InvoiceDetailDrawer;