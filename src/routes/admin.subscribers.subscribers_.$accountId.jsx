import { createFileRoute } from "@tanstack/react-router";
import { SubscriberDetailPage } from "@/pages/admin/subscribers/SubscriberDetailPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/subscribers/subscribers_/$accountId")({
  head: () => pageMeta(t("admin.nav.subscribers")),
  component: SubscriberDetailRoute,
});

function SubscriberDetailRoute() {
  const { accountId } = Route.useParams();
  return <SubscriberDetailPage accountId={accountId} />;
}