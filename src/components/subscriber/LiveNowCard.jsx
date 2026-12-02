import { useEffect, useState } from "react";
import { Image } from "@/components/ui/image";
import { Badge } from "@/components/ui/DsBadge";
import { ProgressBar } from "@/components/subscriber/ProgressBar";
import { CARD_WIDTH } from "@/components/subscriber/ContentRow";
import { cn } from "@/lib/utils";
import { getLanguage, t } from "@/i18n";

/**
 * One channel in the "Live now" row.
 *
 * The progress and the time range are computed after mount: the row is
 * server-rendered, and "now" must not differ between the two renders.
 */
export function LiveNowCard({ item, onOpen }) {
  const [progress, setProgress] = useState(0);
  const [range, setRange] = useState("");

  useEffect(() => {
    const start = new Date(item.now?.start_at ?? 0).getTime();
    const end = new Date(item.now?.end_at ?? 0).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return;
    const now = Date.now();
    setProgress(Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100)));
    const format = (value) =>
      new Date(value).toLocaleTimeString(getLanguage() || "en", {
        hour: "2-digit",
        minute: "2-digit",
      });
    setRange(`${format(start)} – ${format(end)}`);
  }, [item.now?.start_at, item.now?.end_at]);

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={item.name}
      className={cn(
        CARD_WIDTH.landscape,
        "group snap-item shrink-0 text-start",
      )}
    >
      <div className="relative aspect-video overflow-hidden rounded-card border border-line bg-surface">
        {item.logo ? (
          <Image
            src={item.logo}
            alt=""
            className="h-full w-full"
            fittingType="fit"
          />
        ) : (
          <span className="flex h-full items-center justify-center px-3 text-center font-display text-d4 text-ink-muted">
            {item.name}
          </span>
        )}
        <span className="absolute inset-x-0 top-0 flex items-start justify-between p-2">
          <Badge variant="danger">{t("live.live")}</Badge>
          {item.is_test ? (
            <span className="rounded-full bg-dev px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-brand-on">
              {t("live.test_badge")}
            </span>
          ) : null}
        </span>
      </div>
      <div className="mt-2 min-w-0">
        <p className="truncate text-sm font-medium text-ink">{item.name}</p>
        <p className="truncate text-[12px] text-ink-muted">
          {item.now?.title || t("live.guide.live_programming")}
        </p>
        <p className="keep-ltr text-[12px] text-ink-subtle">{range}</p>
        <ProgressBar value={progress} className="mt-1.5" barClassName="bg-danger" />
      </div>
    </button>
  );
}

export default LiveNowCard;