import { createFileRoute } from "@tanstack/react-router";
import { InvoicesPage } from "@/pages/admin/monetisation/InvoicesPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/monetisation/invoices")({
  head: () => pageMeta(t("admin.nav.invoices")),
  component: InvoicesPage,
});