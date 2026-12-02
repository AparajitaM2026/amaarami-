import { createFileRoute } from "@tanstack/react-router";
import { SeriesPage } from "@/pages/subscriber/SeriesPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/series")({
  head: () => pageMeta(t("pages.series.title"), t("pages.series.subtitle")),
  component: SeriesPage,
});