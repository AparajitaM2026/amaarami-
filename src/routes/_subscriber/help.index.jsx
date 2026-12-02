import { createFileRoute } from "@tanstack/react-router";
import { HelpHomePage } from "@/pages/subscriber/HelpHomePage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/help/")({
  head: () => pageMeta(t("pages.help.title"), t("help.home.subtitle")),
  component: HelpHomePage,
});