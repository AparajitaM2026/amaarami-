import { useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Tabs, TabPanel } from "@/components/ui/DsTabs";
import { VideoAssetsPanel } from "@/components/catalogue/video/VideoAssetsPanel";
import { PlaybackErrorsPanel } from "@/components/catalogue/video/PlaybackErrorsPanel";
import { t } from "@/i18n";

const TABS = [
  { value: "assets", label: t("catalogue.video.tab_assets") },
  { value: "errors", label: t("catalogue.video.tab_errors") },
];

/** /admin/content/video-assets — the asset library and the playback errors log. */
export function VideoAssetsPage() {
  const [tab, setTab] = useState("assets");

  return (
    <div>
      <PageHeader title={t("admin.nav.video_assets")} subtitle={t("catalogue.video.subtitle")} />

      <div className="mt-6">
        <Tabs items={TABS} value={tab} onValueChange={setTab}>
          <TabPanel value="assets">
            <VideoAssetsPanel />
          </TabPanel>
          <TabPanel value="errors">
            <PlaybackErrorsPanel />
          </TabPanel>
        </Tabs>
      </div>
    </div>
  );
}

export default VideoAssetsPage;