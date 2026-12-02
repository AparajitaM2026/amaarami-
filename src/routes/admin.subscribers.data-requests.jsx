import { createFileRoute } from "@tanstack/react-router";
import { DataRequestsPage } from "@/pages/admin/DataRequestsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/subscribers/data-requests")({
  head: () => pageMeta(t("admin.nav.data_requests")),
  component: DataRequestsPage,
});