import { Badge } from "@/components/ui/DsBadge";
import { t } from "@/i18n";

const VARIANTS = {
  uploading: "neutral",
  processing: "warning",
  ready: "success",
  failed: "danger",
};

/** Simulated ingest status of a video asset. */
export function VideoStatusPill({ status }) {
  const key = String(status ?? "processing");
  return (
    <Badge variant={VARIANTS[key] ?? "neutral"}>{t(`catalogue.video.status_${key}`)}</Badge>
  );
}

export default VideoStatusPill;