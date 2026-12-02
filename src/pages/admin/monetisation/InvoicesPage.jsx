import { useState } from "react";
import { FileText } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Input, Select, Switch } from "@/components/ui/DsFields";
import { Badge } from "@/components/ui/DsBadge";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { InvoiceDetailDrawer } from "@/components/admin/billing/InvoiceDetailDrawer";
import { useAdminInvoices } from "@/hooks/useMonetisationAdmin";
import { formatLocal } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { t } from "@/i18n";

const DOCUMENT_TYPES = ["", "invoice", "credit_note"];

/** /admin/monetisation/invoices — every invoice and credit note. */
export function InvoicesPage() {
  const [includeSimulated, setIncludeSimulated] = useState(false);
  const [documentType, setDocumentType] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);

  const query = useAdminInvoices({
    include_simulated: includeSimulated,
    credit_notes: documentType === "" ? undefined : documentType === "credit_note",
    search,
  });

  const rows = query.data?.items ?? [];

  return (
    <div>
      <PageHeader title={t("monetisation.invoice_title")} subtitle={t("monetisation.invoice_subtitle")} />

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <Switch checked={includeSimulated} onCheckedChange={setIncludeSimulated} />
          <span className="text-sm text-ink-muted">{t("monetisation.include_simulated")}</span>
        </div>
        <div className="w-44">
          <Select
            value={documentType}
            onValueChange={setDocumentType}
            options={DOCUMENT_TYPES.map((value) => ({
              value,
              label:
                value === "invoice"
                  ? t("monetisation.invoice_title")
                  : value === "credit_note"
                    ? t("monetisation.credit_note")
                    : t("common.all"),
            }))}
          />
        </div>
        <Input
          placeholder={t("monetisation.invoice_no")}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="h-11 w-64"
        />
      </div>

      <div className="mt-4">
        {query.isPending ? (
          <Skeleton className="h-56 w-full rounded-card" />
        ) : query.isError ? (
          <ErrorState message={query.error?.message} onRetry={query.refetch} />
        ) : rows.length === 0 ? (
          <EmptyState icon={FileText} title={t("monetisation.no_invoices")} />
        ) : (
          <div className="overflow-x-auto rounded-card border border-line">
            <table className="w-full min-w-[900px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-elevated text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.invoice_no")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.issued")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.customer")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.billing_company")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.total")}</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.type")}</th>
                  <th scope="col" className="px-4 py-2.5 text-end font-medium" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-line/60 last:border-0 hover:bg-white/5">
                    <td className="px-4 py-3 text-ink">{row.invoice_no}</td>
                    <td className="px-4 py-3 text-ink-muted">
                      {formatLocal(row.issued_at, { dateStyle: "medium", timeStyle: null })}
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{row.customer_email || row.customer_name}</td>
                    <td className="px-4 py-3 text-ink-muted">{row.billing_legal_name || "—"}</td>
                    <td className="px-4 py-3 text-ink">{formatMoney(row.total_minor, row.currency)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={row.is_credit_note ? "info" : "neutral"}>
                        {row.is_credit_note ? t("monetisation.credit_note") : t("monetisation.invoice_title")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-end">
                      <Button size="sm" variant="ghost" onClick={() => setSelected(row.id)}>
                        {t("monetisation.view_invoice")}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <InvoiceDetailDrawer
        invoiceId={selected}
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelected(null)}
      />
    </div>
  );
}

export default InvoicesPage;