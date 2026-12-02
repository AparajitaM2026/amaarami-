import { createFileRoute } from "@tanstack/react-router";
import { SupportTab } from "@/pages/subscriber/account/SupportTab";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/account/support")({
  head: () => pageMeta(t("support.title")),
  component: SupportTab,
});