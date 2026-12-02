import { createFileRoute } from "@tanstack/react-router";
import { OverviewTab } from "@/pages/subscriber/account/OverviewTab";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/account/")({
  head: () => pageMeta(t("pages.account.title"), t("pages.account.subtitle")),
  component: OverviewTab,
});