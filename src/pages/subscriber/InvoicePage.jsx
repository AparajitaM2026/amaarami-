import { useParams } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { DevBadge } from "@/components/ui/DsBadge";
import { useInvoice } from "@/hooks/useBilling";
import { formatLocal } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { t } from "@/i18n";

function Row({ label, children, strong = false }) {
  return (
    <div className="flex items-start justify-between gap-6 py-1.5 text-sm">
      <span className={strong ? "font-medium text-ink" : "text-ink-muted"}>{label}</span>
      <span className={strong ? "font-semibold text-ink" : "text-ink"}>{children}</span>
    </div>
  );
}

/** /account/invoices/:id — the printable invoice or credit note. */
export function InvoicePage() {
  const { invoiceId } = useParams({ strict: false });
  const query = useInvoice(invoiceId);

  if (query.isPending) {
    return <Skeleton className="h-96 w-full rounded-card" />;
  }
  if (query.isError) return <ErrorState message={query.error?.message} onRetry={query.refetch} />;

  const { invoice, billing } = query.data;
  const rate = Number(invoice.tax_breakdown?.rate_bps ?? 0) / 100;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to="/account/billing" className="text-sm text-ink-muted underline underline-offset-4 hover:text-ink">
          {t("billing.invoice.back")}
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-10 items-center gap-2 rounded-field border border-line bg-surface-elevated px-4 text-sm text-ink"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          {t("billing.invoice.print")}
        </button>
      </div>

      <div className="relative mt-4 overflow-hidden rounded-card border border-line bg-white p-8 text-[#111] print:border-0 print:p-0">
        {invoice.is_simulated ? (
          <p className="mb-4 inline-block rounded border border-[#b45309] px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#b45309]">
            {t("billing.invoice.simulated")}
          </p>
        ) : null}

        <div className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <p className="text-[12px] uppercase tracking-[0.1em] text-[#6b7280]">
              {invoice.is_credit_note ? t("billing.invoice.credit_note") : t("billing.invoice.title")}
            </p>
            <h1 className="mt-1 font-display text-[22px] font-semibold">{invoice.invoice_no}</h1>
            <p className="mt-1 text-sm text-[#4b5563]">
              {t("billing.invoice.issued")}:{" "}
              {formatLocal(invoice.issued_at, { dateStyle: "long", timeStyle: null })}
            </p>
          </div>
          <div className="text-end text-sm">
            <p className="font-semibold">{billing?.legal_name ?? "—"}</p>
            {billing?.address ? <p className="mt-0.5 text-[#4b5563]">{billing.address}</p> : null}
            {billing?.tax_id ? (
              <p className="mt-0.5 text-[#4b5563]">
                {t("billing.invoice.from")}: {billing.tax_id}
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-6 border-t border-[#e5e7eb] pt-4">
          <p className="text-[12px] uppercase tracking-[0.1em] text-[#6b7280]">
            {t("billing.invoice.billed_to")}
          </p>
          <p className="mt-1 text-sm font-medium">{invoice.customer_name || invoice.customer_email}</p>
          {invoice.customer_email ? <p className="text-sm text-[#4b5563]">{invoice.customer_email}</p> : null}
          {invoice.customer_country ? (
            <p className="text-sm text-[#4b5563]">{invoice.customer_country}</p>
          ) : null}
        </div>

        <table className="mt-6 w-full border-collapse text-sm">
          <thead>
            <tr className="border-y border-[#e5e7eb] text-[12px] uppercase tracking-[0.06em] text-[#6b7280]">
              <th scope="col" className="py-2 text-start font-medium">{t("billing.invoice.line")}</th>
              <th scope="col" className="py-2 text-end font-medium">{t("billing.invoice.total")}</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-[#e5e7eb]">
              <td className="py-3">{invoice.line_description}</td>
              <td className="py-3 text-end">{formatMoney(invoice.total_minor, invoice.currency)}</td>
            </tr>
          </tbody>
        </table>

        <div className="mt-4 ms-auto max-w-xs">
          <Row label={t("billing.invoice.subtotal")}>
            {formatMoney(invoice.subtotal_minor, invoice.currency)}
          </Row>
          {Number(invoice.tax_breakdown?.discount_minor ?? 0) > 0 ? (
            <Row
              label={t("billing.invoice.discount", {
                code: invoice.tax_breakdown?.coupon_code ?? "",
              })}
            >
              −{formatMoney(invoice.tax_breakdown.discount_minor, invoice.currency)}
            </Row>
          ) : null}
          <Row label={`${t("billing.invoice.tax")} · ${invoice.tax_breakdown?.tax_name ?? "—"}${rate ? ` (${rate}%)` : ""}`}>
            {formatMoney(invoice.tax_minor, invoice.currency)}
          </Row>
          <div className="mt-2 border-t border-[#e5e7eb] pt-2">
            <Row label={t("billing.invoice.total")} strong>
              {formatMoney(invoice.total_minor, invoice.currency)}
            </Row>
          </div>
        </div>

        {invoice.is_simulated ? (
          <p className="mt-6 flex items-center gap-2 text-[11px] text-[#6b7280]">
            <DevBadge />
          </p>
        ) : null}
      </div>
    </div>
  );
}

export default InvoicePage;