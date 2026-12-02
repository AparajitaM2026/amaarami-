import { createFileRoute } from "@tanstack/react-router";
import { BannersPage } from "@/pages/admin/experience/BannersPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/experience/banners")({
  head: () => pageMeta(t("admin.nav.banners")),
  component: BannersPage,
});