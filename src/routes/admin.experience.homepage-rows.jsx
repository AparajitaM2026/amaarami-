import { createFileRoute } from "@tanstack/react-router";
import { HomepageRowsPage } from "@/pages/admin/experience/HomepageRowsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/experience/homepage-rows")({
  head: () => pageMeta(t("admin.nav.homepage_rows")),
  component: HomepageRowsPage,
});