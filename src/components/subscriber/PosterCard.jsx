import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, Info, Lock, Play, Plus, ThumbsDown, ThumbsUp } from "lucide-react";
import { ArtworkPlaceholder } from "@/components/subscriber/ArtworkPlaceholder";
import { MaturityBadge } from "@/components/subscriber/MaturityBadge";
import { ProgressBar } from "@/components/subscriber/ProgressBar";
import { useCanHover } from "@/hooks/useMediaQuery";
import { formatComingLabel } from "@/domain/dates";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const ACTION_CLASS =
  "inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-black/50 text-ink backdrop-blur transition-all duration-150 hover:scale-110 hover:border-white/70 aria-pressed:border-brand aria-pressed:text-brand";

/**
 * 2:3 poster. On desktop, a 300 ms hover intent scales the card to 1.05 and
 * reveals actions; on touch it stays still and a tap opens the detail page.
 */
export function PosterCard({
  title,
  slug,
  year,
  maturity,
  imageUrl,
  badge,
  progress,
  locked = false,
  inMyList = false,
  releaseDate = "",
  ratingValue = null,
  onPlay,
  onToggleList,
  onRate,
  landscape = false,
  className,
}) {
  // A title that is not out yet: dated badge, no Play, no progress.
  const upcoming = Boolean(releaseDate);
  const canHover = useCanHover();
  const timer = useRef(null);
  const [hovered, setHovered] = useState(false);

  useEffect(() => () => clearTimeout(timer.current), []);

  const handleEnter = () => {
    if (!canHover) return;
    timer.current = setTimeout(() => setHovered(true), 300);
  };

  const handleLeave = () => {
    clearTimeout(timer.current);
    setHovered(false);
  };

  const card = (
    <div
      className={cn(
        landscape ? "aspect-video" : "aspect-[2/3]",
        "relative overflow-hidden rounded-lg bg-surface ring-1 ring-white/[0.06] transition-[transform,box-shadow] duration-250 ease-out",
        "group-hover/card:ring-white/25 group-focus-within/card:ring-brand/70",
        hovered && "z-20 scale-105 shadow-[0_24px_60px_rgba(0,0,0,0.7)] ring-brand/60 group-hover/card:ring-brand/60",
      )}
    >
      <div className="h-full w-full transition-transform duration-500 ease-out group-hover/card:scale-[1.04] [&_img]:h-full [&_img]:w-full [&_img]:object-cover">
        <ArtworkPlaceholder title={title} imageUrl={imageUrl} />
      </div>

      {badge ? (
        String(badge).startsWith("#") ? (
          // Ranking: a solid gold tab, the one badge meant to stand out.
          <span className="absolute start-0 top-0 z-[2] rounded-ee-lg bg-brand px-2 py-1 font-display text-[12px] font-extrabold leading-none text-brand-on shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
            {badge}
          </span>
        ) : (
          // "New" and similar: a quiet glass chip so a row of them stays calm.
          <span className="absolute end-1.5 top-1.5 z-[2] rounded-[4px] border border-brand/40 bg-black/60 px-1.5 py-[3px] text-[9.5px] font-bold uppercase leading-none tracking-[0.12em] text-brand backdrop-blur-sm">
            {badge}
          </span>
        )
      ) : null}

      {locked ? (
        <span
          className="absolute inset-0 z-[2] flex flex-col items-center justify-center gap-2 bg-black/60 text-ink backdrop-blur-[2px]"
          title={t("common.locked")}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/40">
            <Lock className="h-4 w-4 text-brand" aria-hidden="true" />
          </span>
          <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-ink-muted">{t("common.locked")}</span>
        </span>
      ) : null}

      {upcoming ? (
        <span className="absolute start-2 bottom-2 z-[3] rounded-full bg-brand px-2 py-0.5 text-[12px] font-semibold text-brand-on">
          {t("discovery.coming_on", { date: formatComingLabel(releaseDate) })}
        </span>
      ) : null}

      {typeof progress === "number" && !upcoming ? (
        <ProgressBar
          value={progress}
          className="absolute bottom-0 start-0 end-0 z-[3] h-1 rounded-none bg-white/20"
        />
      ) : null}

      {slug ? (
        <Link
          to="/title/$slug"
          params={{ slug }}
          aria-label={title}
          className="absolute inset-0 z-[1] rounded-card"
        />
      ) : null}

      {hovered ? (
        <div className="absolute inset-0 z-[4] flex animate-fade-in flex-col justify-end gap-1.5 bg-gradient-to-t from-black/95 via-black/60 to-black/0 p-2.5">
          <p className="clamp-2 font-display text-[14px] font-semibold text-ink">{title}</p>
          <div className="flex items-center gap-2 text-[12px] text-ink-muted">
            {year ? <span>{year}</span> : null}
            <MaturityBadge rating={maturity} />
          </div>
          {/* Compact circular actions that wrap on narrow posters instead of clipping. */}
          <div className="flex flex-wrap items-center gap-1">
            {upcoming ? null : (
              <button
                type="button"
                onClick={onPlay}
                aria-label={t("common.play")}
                title={t("common.play")}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-brand text-brand-on shadow-[0_4px_14px_rgba(245,180,0,0.45)] transition-all duration-150 hover:scale-110 hover:bg-brand-hover"
              >
                <Play className="ms-0.5 h-3.5 w-3.5 fill-current" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              aria-label={inMyList ? t("common.in_my_list") : t("common.add_to_list")}
              title={inMyList ? t("common.in_my_list") : t("common.add_to_list")}
              aria-pressed={inMyList}
              onClick={onToggleList}
              className={ACTION_CLASS}
            >
              {inMyList ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            {onRate ? (
              <>
                <button
                  type="button"
                  aria-label={t("discovery.rate_up")}
                  title={t("discovery.rate_up")}
                  aria-pressed={ratingValue === "up"}
                  onClick={() => onRate(ratingValue === "up" ? null : "up")}
                  className={ACTION_CLASS}
                >
                  <ThumbsUp className={cn("h-3.5 w-3.5", ratingValue === "up" && "fill-current")} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={t("discovery.rate_down")}
                  title={t("discovery.rate_down")}
                  aria-pressed={ratingValue === "down"}
                  onClick={() => onRate(ratingValue === "down" ? null : "down")}
                  className={ACTION_CLASS}
                >
                  <ThumbsDown className={cn("h-3.5 w-3.5", ratingValue === "down" && "fill-current")} aria-hidden="true" />
                </button>
              </>
            ) : null}
            <Link
              to="/title/$slug"
              params={{ slug }}
              aria-label={t("common.more_info")}
              title={t("common.more_info")}
              className={ACTION_CLASS}
            >
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <div
      className={cn("group/card shrink-0", className)}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onFocus={handleEnter}
      onBlur={handleLeave}
    >
      {card}
      {landscape && title ? (
        <div className="mt-2.5 min-w-0 px-0.5">
          <p className="truncate text-[14px] font-semibold text-ink transition-colors duration-150 group-hover/card:text-brand">
            {title}
          </p>
          {year || maturity ? (
            <div className="mt-1 flex items-center gap-2 text-[12px] text-ink-subtle">
              {year ? <span className="keep-ltr">{year}</span> : null}
              <MaturityBadge rating={maturity} />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default PosterCard;