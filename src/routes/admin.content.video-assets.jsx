import { createFileRoute } from "@tanstack/react-router";
import { VideoAssetsPage } from "@/pages/admin/catalogue/VideoAssetsPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

export const Route = createFileRoute("/admin/content/video-assets")({
  head: () => pageMeta(t("admin.nav.video_assets")),
  component: VideoAssetsPage,
});