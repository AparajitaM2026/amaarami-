import { createFileRoute } from "@tanstack/react-router";
import { MoviesPage } from "@/pages/subscriber/MoviesPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/movies")({
  head: () => pageMeta(t("pages.movies.title"), t("pages.movies.subtitle")),
  component: MoviesPage,
});