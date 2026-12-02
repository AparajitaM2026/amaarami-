import { createFileRoute } from "@tanstack/react-router";
import { NotificationsTab } from "@/pages/subscriber/account/NotificationsTab";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/account/notifications")({
  head: () => pageMeta(t("prefs.title")),
  component: NotificationsTab,
});