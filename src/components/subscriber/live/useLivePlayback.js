import { useCallback, useEffect, useRef, useState } from "react";
import Hls from "hls.js";

/**
 * Attaches a live HLS source to a <video>.
 *
 * Native HLS is used where the browser has it (Safari), hls.js everywhere else.
 * The caller decides what a fatal error means: this hook only reports it, so the
 * player can try the backup URL once before giving up.
 */
export function useLivePlayback({ url, videoRef, onFatal }) {
  const [levels, setLevels] = useState([]);
  const [currentLevel, setCurrentLevel] = useState(-1);
  const hlsRef = useRef(null);
  const fatalRef = useRef(onFatal);
  fatalRef.current = onFatal;

  useEffect(() => {
    const video = videoRef.current;
    if (!url || !video) return undefined;

    const nativeHls = Boolean(video.canPlayType("application/vnd.apple.mpegurl"));
    if (nativeHls) {
      video.src = url;
      const onError = () => fatalRef.current?.("blocked");
      video.addEventListener("error", onError);
      return () => {
        video.removeEventListener("error", onError);
        video.removeAttribute("src");
        video.load?.();
      };
    }

    if (!Hls.isSupported()) {
      fatalRef.current?.("unsupported");
      return undefined;
    }

    const hls = new Hls({ lowLatencyMode: true, backBufferLength: 30 });
    hlsRef.current = hls;
    hls.loadSource(url);
    hls.attachMedia(video);
    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      setLevels(
        hls.levels.map((level, index) => ({
          index,
          label: level.height ? `${level.height}p` : `${Math.round((level.bitrate || 0) / 1000)} kbps`,
        })),
      );
    });
    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (!data?.fatal) return;
      fatalRef.current?.(data.type === Hls.ErrorTypes.MEDIA_ERROR ? "fatal" : "blocked");
    });

    return () => {
      hls.destroy();
      hlsRef.current = null;
    };
  }, [url, videoRef]);

  const selectLevel = useCallback((index) => {
    const hls = hlsRef.current;
    if (hls) hls.currentLevel = Number(index);
    setCurrentLevel(Number(index));
  }, []);

  const goLive = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const ranges = video.seekable;
    if (ranges && ranges.length) {
      video.currentTime = Math.max(0, ranges.end(ranges.length - 1) - 0.5);
    }
    video.play?.().catch(() => {});
  }, [videoRef]);

  return { levels, currentLevel, selectLevel, goLive };
}

export default useLivePlayback;