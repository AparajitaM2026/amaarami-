import { useState } from "react";
import { Badge } from "@/components/ui/DsBadge";
import { Button } from "@/components/ui/DsButton";
import { t } from "@/i18n";

/**
 * Title, the film a clip comes from (or the series an original belongs to), and
 * the one button the Short allows.
 */
export function ShortOverlay({ short, onPrimary, onSeries }) {
  const [expanded, setExpanded] = useState(false);
  const linked = short?.linked_title ?? {};
  const isOriginal = short?.short_type === "original";
  const availability = linked.availability;

  const primaryLabel = isOriginal
    ? short?.cta?.label ?? ""
    : availability === "playable"
      ? t("shorts.watch_full_title")
      : availability === "upcoming"
        ? t("shorts.remind_me")
        : availability === "needs_upgrade"
          ? t("shorts.upgrade_to_watch")
          : t("shorts.subscribe_to_watch");

  const ratingCode = isOriginal ? short?.maturity_code ?? "" : linked.maturity_code ?? "";
  const series =
    isOriginal && short?.series_name
      ? short.episode_number
        ? `${short.series_name} · ${t("shorts.episode", { number: short.episode_number })}`
        : short.series_name
      : "";

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/95 via-black/55 to-transparent pb-7 pe-20 ps-4 pt-20 text-start">
      <h2 className="clamp-2 font-display text-[16px] font-bold leading-snug text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)] sm:text-[17px]">
        {short.title}
      </h2>

      {series ? (
        <p className="mt-1 text-[12px] font-medium text-white/85">{series}</p>
      ) : null}

      {isOriginal && short?.series_name && onSeries ? (
        <button
          type="button"
          onClick={() => onSeries(short.series_name)}
          className="pointer-events-auto mt-1 text-[12px] font-semibold text-brand"
        >
          {t("shorts.more_from_series", { series: short.series_name })}
        </button>
      ) : null}

      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-white/80">
        {isOriginal ? null : (
          <>
            <span className="keep-ltr font-medium text-white">{linked.name}</span>
            {linked.year ? <span className="keep-ltr">{linked.year}</span> : null}
          </>
        )}
        {ratingCode ? (
          <span className="keep-ltr rounded border border-white/40 px-1 text-[11px]">
            {ratingCode}
          </span>
        ) : null}
        {availability === "upcoming" && linked.release_date ? (
          <Badge variant="warning">
            {t("shorts.releases_on", { date: new Date(linked.release_date).toLocaleDateString("en-GB") })}
          </Badge>
        ) : null}
      </p>

      {short.description ? (
        <div className="mt-2 max-w-md">
          <p
            className={`text-[12px] leading-relaxed text-white/85 ${
              expanded ? "" : "line-clamp-2"
            }`}
          >
            {short.description}
          </p>
          {short.description.length > 90 ? (
            <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              className="pointer-events-auto mt-1 text-[12px] font-medium text-brand"
            >
              {expanded ? t("shorts.less") : t("shorts.more")}
            </button>
          ) : null}
        </div>
      ) : null}

      {primaryLabel ? (
        <div className="pointer-events-auto mt-3 flex items-center gap-2">
          <Button size="sm" onClick={onPrimary}>
            {primaryLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export default ShortOverlay;