import { createFileRoute } from "@tanstack/react-router";
import { NewPopularPage } from "@/pages/subscriber/NewPopularPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/new")({
  head: () => pageMeta(t("pages.new.title"), t("pages.new.subtitle")),
  component: NewPopularPage,
});