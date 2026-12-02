import { createFileRoute } from "@tanstack/react-router";
import { TranslationsPage } from "@/pages/admin/system/TranslationsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/system/translations")({
  head: () => pageMeta(t("admin.nav.translations")),
  component: TranslationsPage,
});