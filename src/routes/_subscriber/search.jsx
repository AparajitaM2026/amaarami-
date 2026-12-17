import { createFileRoute } from "@tanstack/react-router";
import { SearchPage } from "@/pages/subscriber/SearchPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

function SearchRoute() {
  const { q = "" } = Route.useSearch();
  return <SearchPage key={q} initialTerm={q} />;
}

export const Route = createFileRoute("/_subscriber/search")({
  head: () => pageMeta(t("pages.search.title"), t("pages.search.subtitle")),
  validateSearch: (search) => (search.q ? { q: String(search.q).slice(0, 80) } : {}),
  component: SearchRoute,
});