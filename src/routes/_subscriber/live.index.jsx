import { createFileRoute } from "@tanstack/react-router";
import { LiveGuidePage } from "@/pages/subscriber/LiveGuidePage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/live/")({
  ssr: false,
  head: () => pageMeta(t("live.guide.title")),
  component: LiveGuidePage,
});
