import { createFileRoute } from "@tanstack/react-router";
import { CampaignsAdminPage } from "@/pages/admin/monetisation/CampaignsAdminPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/monetisation/campaigns")({
  head: () => pageMeta(t("admin.nav.campaigns")),
  component: CampaignsAdminPage,
});