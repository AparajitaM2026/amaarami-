import { createFileRoute } from "@tanstack/react-router";
import { TitlesPage } from "@/pages/admin/catalogue/TitlesPage";
import { TITLE_TYPE } from "@/domain/enums";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/content/series")({
  head: () => pageMeta(t("admin.nav.series")),
  component: () => <TitlesPage type={TITLE_TYPE[1]} />,
});