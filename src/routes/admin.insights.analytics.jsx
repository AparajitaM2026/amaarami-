import { createFileRoute } from "@tanstack/react-router";
import { AnalyticsPage } from "@/pages/admin/insights/AnalyticsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/insights/analytics")({
  head: () => pageMeta(t("admin.nav.analytics")),
  component: AnalyticsPage,
});