import { createFileRoute } from "@tanstack/react-router";
import { IntegrationEventsPage } from "@/pages/admin/IntegrationEventsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/system/integration-events")({
  head: () => pageMeta(t("admin.nav.integration_events")),
  component: IntegrationEventsPage,
});