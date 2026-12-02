import { createFileRoute } from "@tanstack/react-router";
import { NotFoundPage } from "@/pages/subscriber/NotFoundPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/404")({
  head: () => pageMeta(t("not_found.title")),
  component: NotFoundPage,
});