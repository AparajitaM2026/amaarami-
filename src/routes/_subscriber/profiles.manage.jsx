import { createFileRoute } from "@tanstack/react-router";
import { ProfilesManagePage } from "@/pages/subscriber/ProfilesManagePage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/profiles/manage")({
  head: () => pageMeta(t("pages.profiles_manage.title"), t("pages.profiles_manage.subtitle")),
  component: ProfilesManagePage,
});