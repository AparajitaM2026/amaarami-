import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { Check, Info, Lock, Play, Plus, ThumbsDown, ThumbsUp, Volume2, VolumeX } from "lucide-react";
import { ArtworkPlaceholder } from "@/components/subscriber/ArtworkPlaceholder";
import { MaturityBadge } from "@/components/subscriber/MaturityBadge";
import { ProgressBar } from "@/components/subscriber/ProgressBar";
import { useCanHover, usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import { formatComingLabel } from "@/domain/dates";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const ACTION_CLASS =
  "inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-white/5 text-ink transition-all duration-150 hover:scale-110 hover:border-white/70 hover:bg-white/10 aria-pressed:border-brand aria-pressed:text-brand";

const PREVIEW_MAX_SECONDS = 10;
const PREVIEW_WIDTH = 410;

/**
 * 2:3 poster. On desktop, hover intent opens a horizontal 16:9 preview card
 * over the poster with a 10-second trailer loop and action buttons;
 * on touch it stays still and a tap opens the detail page.
 */
export function PosterCard({
  title,
  slug,
  year,
  maturity,
  imageUrl,
  backdropUrl = "",
  trailerUrl = "",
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
  const upcoming = Boolean(releaseDate);
  const canHover = useCanHover();
  const reduceMotion = usePrefersReducedMotion();
  const cardRef = useRef(null);
  const enterTimer = useRef(null);
  const leaveTimer = useRef(null);
  const [hovered, setHovered] = useState(false);
  const [coords, setCoords] = useState(null);
  const [videoReady, setVideoReady] = useState(false);
  const [muted, setMuted] = useState(true);
  const [previewProgress, setPreviewProgress] = useState(0);

  useEffect(() => {
    return () => {
      clearTimeout(enterTimer.current);
      clearTimeout(leaveTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!hovered) return undefined;
    const closeOnScroll = () => {
      setHovered(false);
      setVideoReady(false);
      setMuted(true);
    };
    window.addEventListener("scroll", closeOnScroll, { passive: true });
    return () => window.removeEventListener("scroll", closeOnScroll);
  }, [hovered]);

  const computeCoords = () => {
    const el = cardRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const width = Math.min(PREVIEW_WIDTH, window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 12));
    const height = Math.round(rect.height);
    const top = Math.max(12, Math.min(rect.top, window.innerHeight - height - 12));
    return { left, top, width, height };
  };

  const handleEnter = () => {
    if (!canHover) return;
    clearTimeout(leaveTimer.current);
    enterTimer.current = setTimeout(() => {
      const nextCoords = computeCoords();
      if (nextCoords) {
        setCoords(nextCoords);
        setHovered(true);
      }
    }, 200);
  };

  const handleLeave = () => {
    clearTimeout(enterTimer.current);
    leaveTimer.current = setTimeout(() => {
      setHovered(false);
      setVideoReady(false);
      setMuted(true);
      setPreviewProgress(0);
    }, 90);
  };

  const handlePortalEnter = () => {
    clearTimeout(leaveTimer.current);
  };

  const handleTimeUpdate = (event) => {
    const tNow = event.currentTarget.currentTime;
    if (tNow >= PREVIEW_MAX_SECONDS) {
      event.currentTarget.currentTime = 0;
      setPreviewProgress(0);
    } else {
      setPreviewProgress(Math.min(100, (tNow / PREVIEW_MAX_SECONDS) * 100));
    }
  };

  const toggleMute = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setMuted((prev) => !prev);
  };

  const canPreview = Boolean(hovered && trailerUrl && !upcoming && !locked && !reduceMotion);
  const previewStill = backdropUrl || imageUrl;

  const card = (
    <div
      ref={cardRef}
      className={cn(
        landscape ? "aspect-video" : "aspect-[2/3]",
        "relative overflow-hidden rounded-lg bg-surface ring-1 ring-white/[0.06] transition-[transform,box-shadow] duration-250 ease-out",
        "group-hover/card:ring-white/25 group-focus-within/card:ring-brand/70",
      )}
    >
      <div className="h-full w-full transition-transform duration-500 ease-out group-hover/card:scale-[1.04] [&_img]:h-full [&_img]:w-full [&_img]:object-cover">
        <ArtworkPlaceholder title={title} imageUrl={imageUrl} />
      </div>

      {badge ? (
        String(badge).startsWith("#") ? (
          <span className="absolute start-0 top-0 z-[2] rounded-ee-lg bg-brand px-2 py-1 font-display text-[12px] font-extrabold leading-none text-brand-on shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
            {badge}
          </span>
        ) : (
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
    </div>
  );

  const hoverPopover =
    hovered && coords && typeof document !== "undefined"
      ? createPortal(
          <div
            onMouseEnter={handlePortalEnter}
            onMouseLeave={handleLeave}
            style={{ left: coords.left, top: coords.top, width: coords.width, height: coords.height }}
            className="fixed z-[90] flex animate-fade-in flex-col overflow-hidden rounded-xl border border-white/15 bg-surface shadow-[0_28px_80px_rgba(0,0,0,0.92)] ring-1 ring-brand/60"
          >
            {/* Widescreen preview area filling the card height above controls */}
            <div className="relative min-h-0 w-full flex-1 overflow-hidden bg-black">
              {previewStill ? (
                <img
                  src={previewStill}
                  alt={title}
                  className="h-full w-full object-cover"
                />
              ) : null}

              {canPreview ? (
                <video
                  src={trailerUrl}
                  autoPlay
                  loop
                  playsInline
                  muted={muted}
                  preload="metadata"
                  onCanPlay={() => setVideoReady(true)}
                  onTimeUpdate={handleTimeUpdate}
                  className={cn(
                    "absolute inset-0 h-full w-full object-cover transition-opacity duration-300",
                    videoReady ? "opacity-100" : "opacity-0",
                  )}
                />
              ) : null}

              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface via-transparent to-black/30" />

              {canPreview && videoReady ? (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-[2px] bg-white/15">
                  <div
                    className="h-full bg-brand transition-[width] duration-150 ease-linear"
                    style={{ width: `${previewProgress}%` }}
                  />
                </div>
              ) : null}

              {slug ? (
                <Link
                  to="/title/$slug"
                  params={{ slug }}
                  aria-label={title}
                  className="absolute inset-0 z-[1]"
                />
              ) : null}

              <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-[2] flex items-center justify-between">
                {canPreview && videoReady ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-ink backdrop-blur-sm">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />
                    Preview
                  </span>
                ) : (
                  <span />
                )}
                {canPreview ? (
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={muted ? "Unmute preview" : "Mute preview"}
                    className="pointer-events-auto inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-black/70 text-ink backdrop-blur-sm transition-colors hover:border-white/75"
                  >
                    {muted ? (
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                ) : null}
              </div>
            </div>

            {/* Info & action buttons */}
            <div className="space-y-2.5 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate font-display text-[15px] font-semibold text-ink">{title}</p>
                <div className="flex shrink-0 items-center gap-1.5 text-[12px] text-ink-muted">
                  {year ? <span className="keep-ltr">{year}</span> : null}
                  <MaturityBadge rating={maturity} />
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {upcoming ? null : (
                  <button
                    type="button"
                    onClick={onPlay}
                    aria-label={t("common.play")}
                    title={t("common.play")}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand px-3.5 text-[12px] font-bold text-brand-on shadow-[0_4px_16px_rgba(245,180,0,0.45)] transition-all duration-150 hover:scale-105 hover:bg-brand-hover"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    <span>{t("common.play")}</span>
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
                {slug ? (
                  <Link
                    to="/title/$slug"
                    params={{ slug }}
                    aria-label={t("common.more_info")}
                    title={t("common.more_info")}
                    className={cn(ACTION_CLASS, "ms-auto")}
                  >
                    <Info className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : null}
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div
      className={cn("group/card shrink-0", className)}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onFocus={handleEnter}
      onBlur={handleLeave}
    >
      {card}
      {hoverPopover}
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
