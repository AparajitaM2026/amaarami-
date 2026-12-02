import { createFileRoute } from "@tanstack/react-router";
import { TransactionsPage } from "@/pages/admin/monetisation/TransactionsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/monetisation/transactions")({
  head: () => pageMeta(t("admin.nav.transactions")),
  component: TransactionsPage,
});