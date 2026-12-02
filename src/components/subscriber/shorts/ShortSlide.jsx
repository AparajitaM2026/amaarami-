import { useEffect, useRef, useState, useCallback } from "react";
import { Play, Pause, Volume2, Volume1, VolumeX } from "lucide-react";
import { Image } from "@/components/ui/image";
import { ShortActionRail } from "@/components/subscriber/shorts/ShortActionRail";
import { ShortOverlay } from "@/components/subscriber/shorts/ShortOverlay";
import { ShortVideo } from "@/components/subscriber/shorts/ShortVideo";
import { trackShort } from "@/components/subscriber/shorts/shortEvents";
import { t } from "@/i18n";

// Shared session volume & mute state
let sessionVolume = 1.0;

/**
 * One screen of the feed: the 9:16 frame, blurred backdrop, YouTube-style
 * top-left controls (Play/Pause, Volume Slider), center-tap toggle,
 * and bottom progress scrubber.
 */
export function ShortSlide({
  short,
  active,
  near,
  muted,
  captionsOn,
  liked,
  inList,
  isKids,
  onUnmute,
  onToggleMute,
  onToggleCaptions,
  onLike,
  onShare,
  onToggleList,
  onPrimary,
  onSeries,
  onSkip,
}) {
  const videoRef = useRef(null);
  const [failed, setFailed] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [volume, setVolume] = useState(sessionVolume);
  const [isMuted, setIsMuted] = useState(Boolean(muted));
  const [progress, setProgress] = useState(0);
  const [pulse, setPulse] = useState(null); // 'play' | 'pause' | null

  const poster = short?.poster_image || short?.thumbnail_url || "";
  const showList = short?.short_type !== "original" || short?.cta?.type === "title";

  // Sync mute state with parent if changed
  useEffect(() => {
    setIsMuted(Boolean(muted));
  }, [muted]);

  // When slide becomes active, reset play state
  useEffect(() => {
    if (active) {
      setIsPlaying(true);
      trackShort(short.id, "impression");
    } else {
      setIsPlaying(false);
      setProgress(0);
    }
  }, [active, short.id]);

  useEffect(() => {
    if (!failed || !active) return undefined;
    const timer = setTimeout(onSkip, 3000);
    return () => clearTimeout(timer);
  }, [failed, active, onSkip]);

  const triggerPulse = (type) => {
    setPulse(type);
    setTimeout(() => {
      setPulse(null);
    }, 600);
  };

  const togglePlay = useCallback((e) => {
    if (e) e.stopPropagation();
    setIsPlaying((prev) => {
      const next = !prev;
      triggerPulse(next ? "play" : "pause");
      return next;
    });
  }, []);

  const handleToggleMute = useCallback((e) => {
    if (e) e.stopPropagation();
    setIsMuted((prev) => {
      const next = !prev;
      if (onToggleMute) onToggleMute();
      return next;
    });
  }, [onToggleMute]);

  const handleVolumeChange = useCallback((newVol) => {
    sessionVolume = newVol;
    setVolume(newVol);
    if (newVol > 0 && isMuted) {
      setIsMuted(false);
      if (onUnmute) onUnmute();
    }
  }, [isMuted, onUnmute]);

  // Global keyboard shortcuts when this slide is active
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;

      if (e.code === "Space" || e.key === "k" || e.key === "K") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        handleToggleMute();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, togglePlay, handleToggleMute]);

  return (
    <section className="relative flex h-[100dvh] w-full snap-start items-center justify-center overflow-hidden">
      {/* Blurred poster backdrop */}
      {poster ? (
        <Image
          src={poster}
          alt=""
          fittingType="fill"
          className="absolute inset-0 h-full w-full scale-110 opacity-40 blur-2xl"
        />
      ) : null}

      {/* 9:16 Video Container - 100% Full Height (no empty space top or bottom) */}
      <div
        dir="ltr"
        className="group/player relative h-[100dvh] w-full overflow-hidden bg-black shadow-[0_0_80px_rgba(0,0,0,0.9)] sm:aspect-[9/16] sm:h-[100dvh] sm:w-auto sm:ring-1 sm:ring-white/[0.06]"
      >
        {failed ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-surface px-6 text-center">
            <p className="text-sm font-medium text-ink">{t("shorts.cant_play")}</p>
            <button
              type="button"
              onClick={onSkip}
              className="text-[12px] font-semibold text-brand"
            >
              {t("shorts.skip")}
            </button>
          </div>
        ) : (
          <ShortVideo
            short={short}
            active={active}
            near={near}
            muted={isMuted}
            volume={volume}
            isPlaying={isPlaying}
            captionsOn={captionsOn}
            poster={poster}
            videoRefEl={videoRef}
            onProgress={setProgress}
            onFatal={() => setFailed(true)}
          />
        )}

        {/* Click anywhere on video to toggle Play / Pause */}
        <button
          type="button"
          onClick={togglePlay}
          className="absolute inset-0 z-10 flex cursor-pointer items-center justify-center bg-transparent focus:outline-none"
          aria-label={isPlaying ? "Pause video" : "Play video"}
        >
          {/* Animated Center Pulse feedback on pause / play */}
          {pulse && (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-black/60 text-white shadow-2xl backdrop-blur-md transition-all duration-300 animate-in fade-in zoom-in-75">
              {pulse === "play" ? (
                <Play className="ms-1 h-10 w-10 fill-current" />
              ) : (
                <Pause className="h-10 w-10 fill-current" />
              )}
            </div>
          )}
        </button>

        {/* YouTube Shorts Top-Left Controls: Play/Pause + Volume Slider */}
        <div className="absolute start-3.5 top-3.5 z-20 flex items-center gap-2">
          {/* Play / Pause Button */}
          <button
            type="button"
            onClick={togglePlay}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-black/55 text-white backdrop-blur-md transition-transform hover:scale-110 hover:bg-black/80 active:scale-95"
            title={isPlaying ? "Pause (k/space)" : "Play (k/space)"}
            aria-label={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="ms-0.5 h-4 w-4 fill-current" />
            )}
          </button>

          {/* Volume Button & Slider (Awaz Kam / Jyada) */}
          <div className="group/vol flex items-center rounded-full border border-white/10 bg-black/55 p-1 text-white backdrop-blur-md transition-colors hover:bg-black/80">
            <button
              type="button"
              onClick={handleToggleMute}
              className="flex h-7 w-7 items-center justify-center rounded-full text-white transition hover:text-brand"
              title={isMuted || volume === 0 ? "Unmute (m)" : "Mute (m)"}
              aria-label="Toggle mute"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : volume < 0.5 ? (
                <Volume1 className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>

            {/* Expandable Volume Slider */}
            <div className="flex w-0 items-center overflow-hidden transition-all duration-200 ease-out group-hover/vol:w-20 group-hover/vol:pe-2 sm:w-16 sm:pe-2">
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                onClick={(e) => e.stopPropagation()}
                className="h-1 w-full cursor-pointer appearance-none rounded-full bg-white/30 accent-brand hover:accent-brand"
                title={`Volume: ${Math.round((isMuted ? 0 : volume) * 100)}%`}
                aria-label="Volume slider"
              />
            </div>
          </div>
        </div>

        {/* Bottom progress bar in the brand gold */}
        <div className="absolute inset-x-0 bottom-0 z-30 h-[3px] bg-white/15">
          <div
            className="h-full bg-brand shadow-[0_0_8px_rgba(245,180,0,0.7)] transition-[width] duration-100 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Title, tags and details overlay */}
        <ShortOverlay short={short} onPrimary={onPrimary} onSeries={onSeries} />

        {/* Right side Action Rail (Like, Share, List) */}
        <ShortActionRail
          short={short}
          liked={liked}
          likeCount={short.like_count > 0 ? short.like_count : undefined}
          inList={inList}
          muted={isMuted}
          captionsOn={captionsOn}
          hasSubtitles={(short.subtitles ?? []).length > 0}
          canShare={!isKids}
          showList={showList}
          onLike={onLike}
          onShare={onShare}
          onToggleList={onToggleList}
          onToggleCaptions={onToggleCaptions}
          onToggleMute={handleToggleMute}
        />
      </div>
    </section>
  );
}

export default ShortSlide;
