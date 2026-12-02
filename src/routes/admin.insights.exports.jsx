import { createFileRoute } from "@tanstack/react-router";
import { ExportsPage } from "@/pages/admin/insights/ExportsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/insights/exports")({
  head: () => pageMeta(t("admin.nav.exports")),
  component: ExportsPage,
});