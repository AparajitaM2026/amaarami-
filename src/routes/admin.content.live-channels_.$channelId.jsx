import { createFileRoute } from "@tanstack/react-router";
import { LiveChannelEditorPage } from "@/pages/admin/live/LiveChannelEditorPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/content/live-channels_/$channelId")({
  head: () => pageMeta(t("admin.nav.live_channels")),
  component: LiveChannelEditorRoute,
});

function LiveChannelEditorRoute() {
  const { channelId } = Route.useParams();
  return <LiveChannelEditorPage channelId={channelId} />;
}