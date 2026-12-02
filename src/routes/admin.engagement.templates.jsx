import { createFileRoute } from "@tanstack/react-router";
import { TemplatesPage } from "@/pages/admin/notifications/TemplatesPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/engagement/templates")({
  head: () => pageMeta(t("admin.nav.templates")),
  component: TemplatesPage,
});