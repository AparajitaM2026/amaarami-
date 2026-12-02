import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/pages/subscriber/HomePage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/")({
  head: () => pageMeta(t("pages.home.title"), t("pages.home.subtitle")),
  component: HomePage,
});