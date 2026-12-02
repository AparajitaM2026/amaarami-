import { createFileRoute } from "@tanstack/react-router";
import { RefundsPage } from "@/pages/admin/monetisation/RefundsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/monetisation/refunds")({
  head: () => pageMeta(t("admin.nav.refunds")),
  component: RefundsPage,
});