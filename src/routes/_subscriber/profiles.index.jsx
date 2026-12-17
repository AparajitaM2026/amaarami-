import { createFileRoute } from "@tanstack/react-router";
import { ProfilesPage } from "@/pages/subscriber/ProfilesPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/profiles/")({
  // Where to go once a profile is chosen; only a path on this site.
  validateSearch: (search) =>
    typeof search.next === "string" && /^\/(?![/\\])/.test(search.next) ? { next: search.next } : {},
  head: () => pageMeta(t("pages.profiles.title"), t("pages.profiles.subtitle")),
  component: ProfilesRoute,
});

function ProfilesRoute() {
  const { next } = Route.useSearch();
  return <ProfilesPage next={next} />;
}