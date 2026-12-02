import { createFileRoute } from "@tanstack/react-router";
import { RequestsTab } from "@/pages/subscriber/account/RequestsTab";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/account/requests")({
  head: () => pageMeta(t("help.requests.page_title")),
  component: RequestsTab,
});