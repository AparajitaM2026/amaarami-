import { createFileRoute } from "@tanstack/react-router";
import { RightsPage } from "@/pages/admin/catalogue/RightsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/content/rights")({
  head: () => pageMeta(t("admin.nav.rights")),
  component: RightsPage,
});