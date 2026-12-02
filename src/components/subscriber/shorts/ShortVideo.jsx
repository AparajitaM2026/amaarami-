import { useEffect, useRef } from "react";
import { trackShort } from "@/components/subscriber/shorts/shortEvents";

/**
 * The video box of one clip: plays only while active and not paused,
 * loops, updates progress, adjusts volume, and tracks completion.
 */
export function ShortVideo({
  short,
  active,
  muted = false,
  volume = 1,
  isPlaying = true,
  captionsOn = false,
  near = false,
  poster = "",
  onFatal,
  videoRefEl,
  onProgress,
}) {
  const fired = useRef({ view: false, complete: false });
  const url = short?.media?.url || short?.playback_url || short?.stream_url || "";
  const posterImg = poster || short?.poster_image || short?.thumbnail_url || "";

  // Handle Play / Pause based on active state and isPlaying state
  useEffect(() => {
    const node = videoRefEl?.current;
    if (!node) return;
    if (active && isPlaying) {
      const started = node.play();
      if (started?.catch) {
        started.catch(() => {
          // If unmuted autoplay is blocked by browser policy, mute and retry playback
          if (!node.muted) {
            node.muted = true;
            node.play().catch(() => null);
          }
        });
      }
    } else {
      node.pause();
      if (!active) {
        node.currentTime = 0;
      }
    }
  }, [active, isPlaying, videoRefEl]);

  // Handle Volume and Mute
  useEffect(() => {
    const node = videoRefEl?.current;
    if (!node) return;
    node.muted = muted;
    node.volume = Math.max(0, Math.min(1, volume));
  }, [muted, volume, videoRefEl]);

  const onTimeUpdate = () => {
    const node = videoRefEl?.current;
    if (!node) return;

    if (onProgress && node.duration) {
      const pct = (node.currentTime / node.duration) * 100;
      onProgress(pct);
    }

    if (!fired.current.view && node.currentTime >= 3) {
      fired.current.view = true;
      trackShort(short.id, "view_3s", node.currentTime * 1000);
    }
  };

  const onEnded = () => {
    const node = videoRefEl?.current;
    if (!node) return;
    if (!fired.current.complete) {
      fired.current.complete = true;
      trackShort(short.id, "complete", (node.duration || 30) * 1000);
    }
    node.currentTime = 0;
    if (isPlaying && active) {
      const restarted = node.play();
      if (restarted?.catch) restarted.catch(() => null);
    }
  };

  if (!url) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-surface">
        <p className="px-6 text-center text-sm text-ink-muted">
          {short?.title}
        </p>
      </div>
    );
  }

  return (
    <video
      ref={videoRefEl}
      src={url}
      poster={posterImg}
      className="h-full w-full object-cover"
      autoPlay={active}
      playsInline
      loop={false}
      muted={muted}
      preload={active ? "auto" : near ? "metadata" : "none"}
      onTimeUpdate={onTimeUpdate}
      onEnded={onEnded}
      onError={onFatal}
      aria-label={short?.title}
    >
      {(short?.subtitles ?? []).map((track) => (
        <track
          key={track.id}
          kind="captions"
          srcLang={track.language_code}
          src={track.url}
          label={track.language_code.toUpperCase()}
          default={captionsOn && track.is_default}
        />
      ))}
    </video>
  );
}

export default ShortVideo;
