import { createFileRoute } from "@tanstack/react-router";
import { NotificationsPage } from "@/pages/admin/notifications/NotificationsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/engagement/notifications")({
  head: () => pageMeta(t("admin.nav.notifications")),
  component: NotificationsPage,
});