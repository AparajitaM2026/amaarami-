import { createFileRoute } from "@tanstack/react-router";
import { CollectionsPage } from "@/pages/admin/catalogue/CollectionsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/content/collections")({
  head: () => pageMeta(t("admin.nav.collections")),
  component: CollectionsPage,
});