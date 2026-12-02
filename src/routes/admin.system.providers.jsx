import { createFileRoute } from "@tanstack/react-router";
import { ProvidersPage } from "@/pages/admin/ProvidersPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/system/providers")({
  head: () => pageMeta(t("admin.nav.providers")),
  component: ProvidersPage,
});