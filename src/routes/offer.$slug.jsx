import { createFileRoute } from "@tanstack/react-router";
import { OfferPage } from "@/pages/subscriber/OfferPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/offer/$slug")({
  head: () => pageMeta(t("offer.fallback_title")),
  component: OfferRoute,
});

function OfferRoute() {
  const { slug } = Route.useParams();
  return <OfferPage slug={slug} />;
}