import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Play, Plus, Volume2, VolumeX } from "lucide-react";
import { MaturityBadge } from "@/components/subscriber/MaturityBadge";
import { Image } from "@/components/ui/image";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const AUTO_ADVANCE_MS = 12000;

/** A slide needs something to say or something to show, otherwise it is dropped. */
function isRealSlide(item) {
  return Boolean(item && (item.headline || item.title || item.imageUrl));
}

/**
 * Pushes black bars that are part of the trailer's own picture outside the frame.
 * `bars` is the height of one bar as a share of the picture.
 */
function withoutBars(bars) {
  if (!bars) return undefined;
  const scale = 1 / (1 - 2 * bars);
  return { top: `${-bars * scale * 100}%`, height: `${scale * 100}%` };
}

/**
 * Full-bleed cinematic hero banner with dynamic trailer preview.
 * Includes muted video loop after 1.2s, volume unmute control,
 * authentic transparent Bengali logo, and full responsive action buttons.
 */
export function HeroBanner({ slides = [], onPlay, inMyList, onToggleList, className }) {
  const real = slides.filter(isRealSlide);
  const count = real.length;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [videoActive, setVideoActive] = useState(false);
  const videoRef = useRef(null);
  const reduceMotion = usePrefersReducedMotion();
  const timer = useRef(null);
  const videoTimer = useRef(null);
  const position = count ? index % count : 0;
  const slide = real[position];

  // Auto-advance slides
  useEffect(() => {
    if (count < 2 || paused || reduceMotion) return undefined;
    timer.current = setTimeout(() => {
      setIndex((current) => (current + 1) % count);
    }, AUTO_ADVANCE_MS);
    return () => clearTimeout(timer.current);
  }, [count, paused, reduceMotion, index]);

  // Video trailer delay on slide transition
  useEffect(() => {
    setVideoActive(false);
    clearTimeout(videoTimer.current);
    if (!slide?.videoUrl || reduceMotion) return undefined;

    videoTimer.current = setTimeout(() => {
      setVideoActive(true);
    }, 1200);

    return () => clearTimeout(videoTimer.current);
  }, [position, slide?.videoUrl, reduceMotion]);

  if (!slide) return null;

  const heading = slide.headline || slide.title || "";

  return (
    <section
      aria-label={heading}
      className={cn("hero-frame group/hero relative isolate w-full overflow-hidden bg-background", className)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {/* 1. Backdrop image stills */}
      {real.map((item, itemIndex) => (
        <div
          key={item.id ?? itemIndex}
          aria-hidden={itemIndex !== position}
          className={cn(
            "absolute inset-x-0 bottom-0 top-14 sm:top-16 transition-opacity duration-700 ease-out",
            itemIndex === position ? "opacity-100" : "opacity-0 pointer-events-none",
          )}
        >
          {item.imageUrl ? (
            <Image
              src={item.imageUrl}
              alt=""
              fittingType="fill"
              focalPointX={0.5}
              focalPointY={0}
              className="h-full w-full object-cover object-[center_top]"
            />
          ) : (
            <div className="h-full w-full bg-[linear-gradient(140deg,#1d2133_0%,#12141c_55%,#0b0b0f_100%)]" />
          )}
        </div>
      ))}

      {/* 2. Video Trailer Live Background */}
      {slide.videoUrl && videoActive ? (
        <div className="absolute inset-x-0 bottom-0 top-14 sm:top-16 z-[1] overflow-hidden transition-opacity duration-1000 ease-in opacity-100">
          <video
            ref={videoRef}
            key={slide.videoUrl}
            src={slide.videoUrl}
            autoPlay
            loop
            playsInline
            muted={muted}
            style={withoutBars(slide.videoBars)}
            className={cn(
              "absolute inset-x-0 top-0 h-full w-full object-cover",
              slide.videoBars ? "object-center" : "object-[center_top]",
            )}
          />
        </div>
      ) : null}

      {/* 3. Cinema Scrim Overlays */}
      <div className="scrim-top pointer-events-none absolute inset-0 z-[2]" aria-hidden="true" />
      <div className="scrim-start pointer-events-none absolute inset-0 z-[2]" aria-hidden="true" />
      <div className="scrim-bottom pointer-events-none absolute inset-0 z-[2]" aria-hidden="true" />

      {/* 4. Hero Content Block — keyed on the slide so each change re-animates. */}
      <div className="page-x relative z-10 flex h-full flex-col justify-end pb-10 sm:pb-14 md:pb-[min(14.4vh,10.125vw)]">
        <div key={slide.id ?? position} className="max-w-[600px] animate-fade-up">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {slide.badge ? (
              <span className="rounded-md bg-brand px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.1em] text-brand-on shadow-md">
                {slide.badge}
              </span>
            ) : null}
            <MaturityBadge rating={slide.maturity} />
            {slide.videoUrl && videoActive ? (
              <span className="glass flex items-center gap-1.5 rounded-full border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-ink">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />
                Trailer Preview
              </span>
            ) : null}
          </div>

          {/* Bengali Title Logo or Heading */}
          {slide.logoUrl ? (
            <div className="mb-4">
              <img
                src={slide.logoUrl}
                alt={heading}
                className="max-h-16 sm:max-h-20 md:max-h-24 max-w-[280px] sm:max-w-[360px] object-contain object-left drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)]"
              />
            </div>
          ) : (
            <h1 className="clamp-2 text-shadow-hero text-balance font-display text-[34px] font-extrabold leading-[1.02] tracking-[-0.03em] text-ink sm:text-[46px] md:text-[60px]">
              {heading}
            </h1>
          )}

          {slide.synopsis ? (
            <p className="clamp-3 mt-3 max-w-[48ch] text-[14px] leading-relaxed text-white/80 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)] sm:text-[16px]">
              {slide.synopsis}
            </p>
          ) : null}

          {/* Action Buttons */}
          <div className="mt-6 flex flex-wrap items-center gap-3 sm:mt-7">
            <button
              type="button"
              onClick={() => onPlay?.(slide)}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-7 text-[15px] font-bold text-brand-on shadow-[0_10px_30px_-8px_rgba(245,180,0,0.6)] transition-all duration-150 ease-out hover:scale-[1.04] hover:bg-brand-hover active:scale-95 sm:h-12"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              {t("common.play")}
            </button>
            {slide.titleId && onToggleList ? (
              <button
                type="button"
                aria-pressed={Boolean(inMyList?.(slide.titleId))}
                onClick={() => onToggleList(slide.titleId)}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 text-sm font-semibold text-ink backdrop-blur-md transition-all duration-150 ease-out hover:border-white/60 hover:bg-white/20 active:scale-95 sm:h-12"
              >
                {inMyList?.(slide.titleId) ? (
                  <Check className="h-4 w-4 text-brand" aria-hidden="true" />
                ) : (
                  <Plus className="h-4 w-4" aria-hidden="true" />
                )}
                {inMyList?.(slide.titleId) ? t("common.in_my_list") : t("common.add_to_list")}
              </button>
            ) : null}
            {slide.slug ? (
              <Link
                to="/title/$slug"
                params={{ slug: slide.slug }}
                className="group/more inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-white/90 transition-colors duration-150 ease-out hover:text-brand sm:h-12"
              >
                {t("common.more_info")}
                <ArrowRight className="h-[18px] w-[18px] transition-transform duration-150 group-hover/more:translate-x-0.5 rtl:rotate-180" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      {/* 5. Controls: Prev/Next Arrows, Audio Toggle and Slide Indicators */}
      {count > 1 ? (
        <>
          <button
            type="button"
            onClick={() => setIndex((current) => (current - 1 + count) % count)}
            aria-label={t("common.previous")}
            className="glass absolute start-3 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 text-ink opacity-0 shadow-[0_8px_24px_rgba(0,0,0,0.55)] transition-all duration-200 hover:scale-110 hover:border-brand/70 hover:text-brand group-hover/hero:opacity-100 focus-visible:opacity-100 md:inline-flex"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setIndex((current) => (current + 1) % count)}
            aria-label={t("common.next")}
            className="glass absolute end-3 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 text-ink opacity-0 shadow-[0_8px_24px_rgba(0,0,0,0.55)] transition-all duration-200 hover:scale-110 hover:border-brand/70 hover:text-brand group-hover/hero:opacity-100 focus-visible:opacity-100 md:inline-flex"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </>
      ) : null}

      <div className="absolute bottom-4 end-[var(--page-x)] z-20 flex items-center gap-3 sm:bottom-12 md:bottom-16">
        {slide.videoUrl && videoActive ? (
          <button
            type="button"
            onClick={() => setMuted((prev) => !prev)}
            aria-label={muted ? "Unmute preview audio" : "Mute preview audio"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-black/60 text-white backdrop-blur shadow-lg transition-all duration-150 hover:scale-110 hover:border-white hover:bg-black/80"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-white/80" />
            ) : (
              <Volume2 className="h-4 w-4 text-brand" />
            )}
          </button>
        ) : null}

        {count > 1 ? (
          <div className="flex items-center gap-2">
            {real.map((item, itemIndex) => (
              <button
                key={item.id ?? itemIndex}
                type="button"
                onClick={() => setIndex(itemIndex)}
                aria-label={item.headline || item.title}
                aria-current={itemIndex === position ? "true" : undefined}
                className={cn(
                  "h-1 rounded-full transition-all duration-300 ease-out",
                  itemIndex === position
                    ? "w-8 bg-brand shadow-[0_0_10px_rgba(245,180,0,0.6)]"
                    : "w-3 bg-white/30 hover:bg-white/60",
                )}
              />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default HeroBanner;
