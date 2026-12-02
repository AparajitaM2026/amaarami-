import { createFileRoute } from "@tanstack/react-router";
import { PeoplePage } from "@/pages/admin/catalogue/PeoplePage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/content/people")({
  head: () => pageMeta(t("admin.nav.people")),
  component: PeoplePage,
});