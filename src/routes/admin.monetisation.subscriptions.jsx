import { createFileRoute } from "@tanstack/react-router";
import { SubscriptionsPage } from "@/pages/admin/monetisation/SubscriptionsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/monetisation/subscriptions")({
  head: () => pageMeta(t("admin.nav.subscriptions")),
  component: SubscriptionsPage,
});