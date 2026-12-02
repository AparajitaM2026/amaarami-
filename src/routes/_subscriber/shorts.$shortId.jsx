import { createFileRoute } from "@tanstack/react-router";
import { ShortsFeedPage } from "@/pages/subscriber/ShortsFeedPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

function ShortDeepLink() {
  const { shortId } = Route.useParams();
  return <ShortsFeedPage initialShortId={shortId} />;
}

export const Route = createFileRoute("/_subscriber/shorts/$shortId")({
  head: () => pageMeta(t("nav.shorts")),
  component: ShortDeepLink,
});