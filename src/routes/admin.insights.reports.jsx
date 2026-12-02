import { createFileRoute } from "@tanstack/react-router";
import { ReportsPage } from "@/pages/admin/insights/ReportsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/insights/reports")({
  head: () => pageMeta(t("admin.nav.reports")),
  component: ReportsPage,
});