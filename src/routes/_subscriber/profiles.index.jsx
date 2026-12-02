import { createFileRoute } from "@tanstack/react-router";
import { ProfilesPage } from "@/pages/subscriber/ProfilesPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/profiles/")({
  head: () => pageMeta(t("pages.profiles.title"), t("pages.profiles.subtitle")),
  component: ProfilesPage,
});