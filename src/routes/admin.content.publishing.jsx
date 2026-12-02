import { createFileRoute } from "@tanstack/react-router";
import { PublishingQueuePage } from "@/pages/admin/catalogue/PublishingQueuePage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/content/publishing")({
  head: () => pageMeta(t("admin.nav.publishing")),
  component: PublishingQueuePage,
});