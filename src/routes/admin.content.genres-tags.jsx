import { createFileRoute } from "@tanstack/react-router";
import { GenresTagsPage } from "@/pages/admin/catalogue/GenresTagsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/content/genres-tags")({
  head: () => pageMeta(t("admin.nav.genres_tags")),
  component: GenresTagsPage,
});