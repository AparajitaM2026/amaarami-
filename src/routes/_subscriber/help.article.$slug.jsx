import { createFileRoute } from "@tanstack/react-router";
import { HelpArticlePage } from "@/pages/subscriber/HelpArticlePage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

function ArticleRoute() {
  const { slug } = Route.useParams();
  return <HelpArticlePage slug={slug} />;
}

export const Route = createFileRoute("/_subscriber/help/article/$slug")({
  head: () => pageMeta(t("pages.help.title")),
  component: ArticleRoute,
});