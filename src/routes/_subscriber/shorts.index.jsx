import { createFileRoute } from "@tanstack/react-router";
import { ShortsSectionPage } from "@/pages/subscriber/ShortsSectionPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/shorts/")({
  head: () => pageMeta(t("nav.shorts", "Shorts")),
  component: ShortsSectionPage,
});
