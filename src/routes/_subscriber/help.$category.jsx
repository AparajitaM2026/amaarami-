import { createFileRoute } from "@tanstack/react-router";
import { HelpCategoryPage } from "@/pages/subscriber/HelpCategoryPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

function CategoryRoute() {
  const { category } = Route.useParams();
  return <HelpCategoryPage category={category} />;
}

export const Route = createFileRoute("/_subscriber/help/$category")({
  head: () => pageMeta(t("pages.help.title")),
  component: CategoryRoute,
});