import { createFileRoute } from "@tanstack/react-router";
import { redirectWhenFree } from "@/config/access";
import { InvoicePage } from "@/pages/subscriber/InvoicePage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/account/invoices/$invoiceId")({
  beforeLoad: redirectWhenFree,
  ssr: false,
  head: () => pageMeta(t("billing.invoice.title")),
  component: InvoicePage,
});