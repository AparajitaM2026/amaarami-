import { createFileRoute } from "@tanstack/react-router";
import { SubscriptionDetailPage } from "@/pages/admin/monetisation/SubscriptionDetailPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/monetisation/subscriptions_/$subscriptionId")({
  head: () => pageMeta(t("monetisation.detail_title")),
  component: SubscriptionDetailPage,
});