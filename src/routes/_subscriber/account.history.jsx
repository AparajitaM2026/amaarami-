import { createFileRoute } from "@tanstack/react-router";
import { HistoryTab } from "@/pages/subscriber/account/HistoryTab";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/account/history")({
  head: () => pageMeta(t("account.tabs.history"), t("history.subtitle")),
  component: HistoryTab,
});