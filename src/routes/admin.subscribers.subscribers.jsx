import { createFileRoute } from "@tanstack/react-router";
import { SubscribersPage } from "@/pages/admin/subscribers/SubscribersPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/subscribers/subscribers")({
  head: () => pageMeta(t("admin.nav.subscribers")),
  component: SubscribersPage,
});