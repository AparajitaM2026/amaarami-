import { createFileRoute } from "@tanstack/react-router";
import { TitlePage } from "@/pages/subscriber/TitlePage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

function TitleRoute() {
  const { slug } = Route.useParams();
  return <TitlePage slug={slug} />;
}

export const Route = createFileRoute("/_subscriber/title/$slug")({
  head: () => pageMeta(t("pages.title.title")),
  component: TitleRoute,
});