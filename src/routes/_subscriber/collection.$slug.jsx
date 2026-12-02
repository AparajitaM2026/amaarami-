import { createFileRoute } from "@tanstack/react-router";
import { CollectionPage } from "@/pages/subscriber/CollectionPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/collection/$slug")({
  head: () => pageMeta(t("pages.collection.title"), t("pages.collection.subtitle")),
  component: CollectionRoute,
});

function CollectionRoute() {
  const { slug } = Route.useParams();
  return <CollectionPage slug={slug} />;
}