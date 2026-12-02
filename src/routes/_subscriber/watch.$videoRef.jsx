import { createFileRoute } from "@tanstack/react-router";
import { WatchPage } from "@/pages/subscriber/WatchPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

function WatchRoute() {
  const { videoRef } = Route.useParams();
  const { ep } = Route.useSearch();
  return <WatchPage videoRef={videoRef} initialEpisodeId={ep ?? ""} />;
}

export const Route = createFileRoute("/_subscriber/watch/$videoRef")({
  validateSearch: (search) => ({ ep: search.ep ? String(search.ep) : undefined }),
  head: () => pageMeta(t("pages.watch.title")),
  component: WatchRoute,
});