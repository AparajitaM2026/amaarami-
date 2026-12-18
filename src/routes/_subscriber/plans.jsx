import { createFileRoute } from "@tanstack/react-router";
import { PlansPage } from "@/pages/subscriber/PlansPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/_subscriber/plans")({
  validateSearch: (search) => ({
    reason: typeof search.reason === "string" ? search.reason : undefined,
  }),
  head: () => pageMeta(t("pages.plans.title"), t("pages.plans.subtitle")),
  component: PlansPage,
});