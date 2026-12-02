import { createFileRoute } from "@tanstack/react-router";
import { TitlesPage } from "@/pages/admin/catalogue/TitlesPage";
import { TITLE_TYPE } from "@/domain/enums";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/content/titles")({
  head: () => pageMeta(t("admin.nav.titles")),
  component: () => <TitlesPage type={TITLE_TYPE[0]} />,
});