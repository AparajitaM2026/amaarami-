import { createFileRoute } from "@tanstack/react-router";
import { SearchPage } from "@/pages/subscriber/SearchPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/search")({
  head: () => pageMeta(t("pages.search.title"), t("pages.search.subtitle")),
  component: SearchPage,
});