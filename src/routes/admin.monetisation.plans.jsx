import { createFileRoute } from "@tanstack/react-router";
import { PlansAdminPage } from "@/pages/admin/monetisation/PlansAdminPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/monetisation/plans")({
  head: () => pageMeta(t("admin.nav.plans")),
  component: PlansAdminPage,
});