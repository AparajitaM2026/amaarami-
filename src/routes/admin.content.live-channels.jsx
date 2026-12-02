import { createFileRoute } from "@tanstack/react-router";
import { LiveChannelsPage } from "@/pages/admin/live/LiveChannelsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/content/live-channels")({
  head: () => pageMeta(t("admin.nav.live_channels")),
  component: LiveChannelsPage,
});