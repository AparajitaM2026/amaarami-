import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/pages/subscriber/LegalPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

function LegalRoute() {
  const { docType } = Route.useParams();
  return <LegalPage docType={docType} />;
}

export const Route = createFileRoute("/_subscriber/legal/$docType")({
  head: () => pageMeta(t("pages.legal.title")),
  component: LegalRoute,
});