import { createFileRoute } from "@tanstack/react-router";
import { TitleEditorPage } from "@/pages/admin/catalogue/TitleEditorPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/content/series_/$titleId")({
  head: () => pageMeta(t("catalogue.title.editor_title")),
  component: TitleEditorPage,
});