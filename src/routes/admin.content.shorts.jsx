import { createFileRoute } from "@tanstack/react-router";
import { ShortsPage } from "@/pages/admin/shorts/ShortsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/content/shorts")({
  head: () => pageMeta(t("admin.shorts.title")),
  component: ShortsPage,
});