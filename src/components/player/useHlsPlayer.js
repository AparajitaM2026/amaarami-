import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";

/**
 * Attaches the simulated stream to a <video>: hls.js for .m3u8 where the
 * browser has no native HLS, native playback otherwise (MP4 and Safari HLS).
 * Exposes the quality and audio-track menus HLS provides.
 */
export function useHlsPlayer({ url, videoRef, onFatal }) {
  const hlsRef = useRef(null);
  const fatalRef = useRef(onFatal);
  const [levels, setLevels] = useState([]);
  const [level, setLevel] = useState(-1);
  const [audioTracks, setAudioTracks] = useState([]);
  const [audioIndex, setAudioIndex] = useState(-1);

  useEffect(() => {
    fatalRef.current = onFatal;
  }, [onFatal]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !url) return undefined;

    const isHls = /\.m3u8(\?|$)/i.test(url);
    if (isHls && Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true });
      hlsRef.current = hls;
      hls.loadSource(url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setLevels(hls.levels.map((row, index) => ({ index, height: row.height, bitrate: row.bitrate })));
      });
      hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, () => {
        setAudioTracks(hls.audioTracks ?? []);
        setAudioIndex(hls.audioTrack ?? -1);
      });
      hls.on(Hls.Events.LEVEL_SWITCHED, (_event, data) => {
        setLevel(hls.autoLevelEnabled ? -1 : data.level);
      });
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data?.fatal) return;
        setLevels([]);
        fatalRef.current?.(data.type === "networkError" ? "network" : "stream", data.details ?? "");
      });
      return () => {
        hls.destroy();
        hlsRef.current = null;
      };
    }

    video.src = url;
    return () => {
      video.removeAttribute("src");
      video.load();
    };
  }, [url, videoRef]);

  const setQuality = (index) => {
    setLevel(index);
    if (hlsRef.current) hlsRef.current.currentLevel = index;
  };

  const setAudio = (index) => {
    setAudioIndex(index);
    if (hlsRef.current && index >= 0) hlsRef.current.audioTrack = index;
  };

  return { levels, level, setQuality, audioTracks, audioIndex, setAudio };
}

export default useHlsPlayer;