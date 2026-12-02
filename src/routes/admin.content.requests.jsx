import { createFileRoute } from "@tanstack/react-router";
import { ContentRequestsPage } from "@/pages/admin/content/ContentRequestsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/content/requests")({
  head: () => pageMeta(t("admin.nav.content_requests")),
  component: ContentRequestsPage,
});