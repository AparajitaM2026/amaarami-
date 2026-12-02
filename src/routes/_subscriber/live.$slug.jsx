import { createFileRoute } from "@tanstack/react-router";
import { LivePlayerPage } from "@/pages/subscriber/LivePlayerPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/live/$slug")({
  ssr: false,
  head: () => pageMeta(t("live.guide.title")),
  component: LivePlayerRoute,
});

function LivePlayerRoute() {
  const { slug } = Route.useParams();
  return <LivePlayerPage slug={slug} />;
}