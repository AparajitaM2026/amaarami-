import { createFileRoute } from "@tanstack/react-router";
import { HelpAdminPage } from "@/pages/admin/help/HelpAdminPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/content/help")({
  head: () => pageMeta(t("admin.nav.help_articles")),
  component: HelpAdminPage,
});