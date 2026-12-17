import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useActiveProfile } from "@/components/profile/ActiveProfileContext";
import { useAuth } from "@/lib/AuthContext";
import { useCatalogTitle } from "@/hooks/useCatalogTitle";
import { useCountry } from "@/hooks/useCountry";
import { useHlsPlayer } from "@/components/player/useHlsPlayer";
import { PlayerControls } from "@/components/player/PlayerControls";
import {
  NextEpisodePrompt,
  PlayerErrorOverlay,
  ResumePrompt,
  SkipIntroButton,
  StillWatchingPrompt,
  StreamsBlockedOverlay,
  SuspendedAccountOverlay,
} from "@/components/player/PlayerOverlays";
import { Badge } from "@/components/ui/DsBadge";
import { Spinner } from "@/components/ui/DsSkeleton";
import { playbackService } from "@/services/playbackService";
import { getDeviceKey } from "@/lib/deviceKey";
import { getDeviceSession } from "@/lib/deviceSession";
import { formatClock } from "@/domain/dates";
import { cn } from "@/lib/utils";
import { AppError } from "@/domain/errors";
import { t } from "@/i18n";

const REASONS = [
  "not_found",
  "not_published",
  "not_available_in_country",
  "maturity",
  "plan",
  "device",
  "device_revoked",
  "device_limit",
  "session_ended",
  "too_many_streams",
  "upcoming",
  "account_suspended",
];

/**
 * The sentence under the overlay heading. Every playback reason has its own
 * text; anything unexpected falls back to a readable sentence so a raw key can
 * never reach the screen. The small code line stays for support.
 */
function reasonText(reason) {
  const key = `player.reason_${reason ?? "unknown"}`;
  const text = t(key);
  return text === key ? t("player.error_stream") : text;
}

/** /watch/:videoRef — the full-screen player. */
export function WatchPage({ videoRef, initialEpisodeId = "" }) {
  const navigate = useNavigate();
  const { activeProfile } = useActiveProfile();
  const { country } = useCountry();
  const titleQuery = useCatalogTitle("", videoRef);
  const title = titleQuery.data;
  const { isAuthenticated, isLoadingAuth } = useAuth();
  const profileId = activeProfile?.id ?? "";
  // Members watch as a profile, so their place is kept; visitors watch without one.
  const canStart = Boolean(profileId) || (!isLoadingAuth && !isAuthenticated);

  const containerRef = useRef(null);
  const videoRefEl = useRef(null);
  const startedFor = useRef("");
  const autoplayCount = useRef(0);
  const resumedRef = useRef(false);
  // Last position each session reported, kept outside React state so an unload
  // (when the <video> ref is already detached) still sends the real position.
  const lastSample = useRef(new Map());
  // The session this tab currently holds, readable inside callbacks.
  const sessionRef = useRef(null);
  // When the last heartbeat left, so timeupdate cannot flood the server.
  const lastBeat = useRef(0);

  const [session, setSession] = useState(null);
  const [episodeId, setEpisodeId] = useState(initialEpisodeId);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(true);
  const [resumeAt, setResumeAt] = useState(0);
  const [resumeAsked, setResumeAsked] = useState(false);
  const [stillWatching, setStillWatching] = useState(false);
  const [nextPrompt, setNextPrompt] = useState(null);
  const [countdown, setCountdown] = useState(10);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [activeSubtitle, setActiveSubtitle] = useState("");
  const [activeAudio, setActiveAudio] = useState(-1);

  const report = useCallback(
    (code, message) => {
      if (!session?.session_id) return;
      playbackService
        .reportError({
          sessionId: session.session_id,
          errorCode: code,
          message,
          playerVersion: session.player_version,
          browser: typeof navigator === "undefined" ? "" : navigator.userAgent,
        })
        .catch(() => {});
    },
    [session],
  );

  const onFatal = useCallback(
    (code, details) => {
      setError({ code, reason: code, message: t("player.error_stream"), details });
      report(code, details);
    },
    [report],
  );

  const player = useHlsPlayer({ url: session?.playback_url ?? "", videoRef: videoRefEl, onFatal });

  // Start as soon as a stream is attached. Some browsers fetch no media data
  // (so "loadedmetadata" never fires) until play() is called, which left the
  // player black at 0:00. A saved position past 30s asks first instead.
  const playbackUrl = session?.playback_url ?? "";
  useEffect(() => {
    const video = videoRefEl.current;
    if (!video || !playbackUrl || resumedRef.current) return;
    if (resumeAt > 30) {
      setResumeAsked(true);
      return;
    }
    resumedRef.current = true;
    video.play().catch(() => {
      // Autoplay with sound was refused: start muted instead.
      video.muted = true;
      setMuted(true);
      video.play().catch(() => {});
    });
    // Only a new stream should trigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playbackUrl]);

  /* ------------------------------ the session ---------------------------- */
  const start = useCallback(
    async (episode) => {
      if (!canStart) return;
      setBusy(true);
      setError(null);
      // This tab's own previous session is released first: only one stream of
      // this tab may hold a slot, and ending it here is this tab's own choice.
      const previous = sessionRef.current;
      if (previous?.session_id) {
        const sample = lastSample.current.get(previous.session_id);
        await playbackService
          .stop({
            sessionId: previous.session_id,
            positionSec: sample?.position ?? 0,
            durationSec: sample?.duration ?? 0,
          })
          .catch(() => {});
        lastSample.current.delete(previous.session_id);
        sessionRef.current = null;
        setSession(null);
      }
      try {
        const data = await playbackService.start({
          profileId,
          titleId: videoRef,
          episodeId: episode,
          // Always the browser's own key: generated and stored when missing.
          deviceKey: getDeviceKey(),
          sessionStartedAt: getDeviceSession().started_at,
          country,
        });
        setSession(data);
        sessionRef.current = data;
        setResumeAt(data.resume_position_sec ?? 0);
        setResumeAsked(false);
        resumedRef.current = false;
        setNextPrompt(null);
        setStillWatching(false);
        setCurrentTime(0);
        setDuration(data.duration_sec || 0);
      } catch (err) {
        const code = err instanceof AppError ? err.code : "unknown";
        const reason = err?.message && REASONS.includes(err.message) ? err.message : code;
        setError({
          code: reason,
          reason,
          message: err?.message ?? "",
          details: err?.details ?? null,
        });
        if (code === "conflict" && err?.details?.sessions) {
          setError({
            code: "too_many_streams",
            reason: "too_many_streams",
            sessions: err.details.sessions,
            maxStreams: Number(err.details.max_streams) || 1,
          });
        }
      } finally {
        setBusy(false);
      }
    },
    [canStart, country, profileId, videoRef],
  );

  useEffect(() => {
    if (!canStart || !title?.title_id) return;
    const key = `${title.title_id}:${episodeId}`;
    if (startedFor.current === key) return;
    startedFor.current = key;
    start(episodeId);
  }, [canStart, episodeId, start, title?.title_id]);

  // Leaving the player ends the session and releases the stream slot.
  useEffect(() => {
    const id = session?.session_id;
    if (!id) return undefined;
    return () => {
      // On unmount the <video> ref is already null, so reading it here used to
      // send 0/0 and wipe the real position. Use the last reported sample.
      const sample = lastSample.current.get(id);
      playbackService
        .stop({
          sessionId: id,
          positionSec: sample?.position ?? 0,
          durationSec: sample?.duration ?? 0,
        })
        .catch(() => {});
      lastSample.current.delete(id);
    };
  }, [session?.session_id]);

  /* ------------------------------- heartbeat ----------------------------- */
  useEffect(() => {
    const id = session?.session_id;
    if (!id) return undefined;
    const every = Math.max(5, Number(session.settings?.progress_save_interval_sec) || 15) * 1000;

    const save = () => {
      // While the "resume or start over" choice is open the media sits at 0;
      // saving then would erase the position the prompt is offering.
      if (resumeAt > 30 && !resumedRef.current) return undefined;
      const video = videoRefEl.current;
      const sample = video
        ? { position: video.currentTime, duration: video.duration || session.duration_sec || 0 }
        : lastSample.current.get(id);
      if (!sample) return;
      return playbackService
        .heartbeat({
          sessionId: id,
          positionSec: sample.position,
          durationSec: sample.duration,
        })
        .catch((err) => {
          // An expired session the server took back is not an error. A real end
          // (user, admin, revoked device) stops the player; a plan that filled
          // up while the tab was away offers the streams to stop.
          if (err?.code === "conflict") {
            videoRefEl.current?.pause();
            setError({
              code: "too_many_streams",
              reason: "too_many_streams",
              sessions: err?.details?.sessions ?? [],
              maxStreams: Number(err?.details?.max_streams) || 1,
            });
            return;
          }
          if (err?.code !== "forbidden") return;
          videoRefEl.current?.pause();
          setError({ code: "session_ended", reason: "session_ended", message: t("player.error_session") });
        });
    };

    const timer = setInterval(() => {
      const video = videoRefEl.current;
      if (!video || video.paused) return;
      lastBeat.current = Date.now();
      save();
    }, every);

    // Pause, a finished seek and leaving the tab all save immediately.
    const video = videoRefEl.current;
    const onPause = () => {
      if (video && !video.ended) save();
    };
    const onSeeked = () => save();
    const onHidden = () => {
      if (document.visibilityState === "hidden") save();
    };
    // Browsers slow timers in a hidden tab, so the media element's own progress
    // keeps the session (and its stream slot) alive while the video plays.
    const onTick = () => {
      const node = videoRefEl.current;
      if (!node || node.paused || node.ended) return;
      if (Date.now() - lastBeat.current < every) return;
      lastBeat.current = Date.now();
      save();
    };
    video?.addEventListener("pause", onPause);
    video?.addEventListener("seeked", onSeeked);
    video?.addEventListener("timeupdate", onTick);
    document.addEventListener("visibilitychange", onHidden);

    // The page itself is going away (reload, tab close, browser back): a
    // keepalive request still leaves the browser, so the position survives and
    // the stream slot is released.
    const onPageHide = () => {
      const sample = lastSample.current.get(id);
      if (!sample) return;
      playbackService.stopOnUnload({
        sessionId: id,
        positionSec: sample.position,
        durationSec: sample.duration,
      });
    };
    window.addEventListener("pagehide", onPageHide);

    return () => {
      clearInterval(timer);
      video?.removeEventListener("pause", onPause);
      video?.removeEventListener("seeked", onSeeked);
      video?.removeEventListener("timeupdate", onTick);
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [session]);

  /* ------------------------------- subtitles ----------------------------- */
  useEffect(() => {
    const video = videoRefEl.current;
    if (!video) return;
    const tracks = video.textTracks ?? [];
    for (let index = 0; index < tracks.length; index += 1) {
      const track = tracks[index];
      const match = (session?.subtitles ?? [])[index];
      track.mode = activeSubtitle && match?.id === activeSubtitle ? "showing" : "hidden";
    }
  }, [activeSubtitle, session]);

  // Audio defaults: the profile, then the asset's own default track.
  useEffect(() => {
    if (!session) return;
    const preferred = (session.audio_tracks ?? []).findIndex(
      (row) => row.language_code === activeProfile?.audio_language,
    );
    const fallback = (session.audio_tracks ?? []).findIndex((row) => row.is_default);
    if (preferred >= 0) player.setAudio(preferred);
    else if (fallback >= 0) player.setAudio(fallback);
    const subtitle = (session.subtitles ?? []).findIndex((row) => row.is_default);
    if (subtitle >= 0) setActiveSubtitle(session.subtitles[subtitle].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  /* ------------------------------ video events --------------------------- */
  const onTime = () => {
    const video = videoRefEl.current;
    if (!video) return;
    if (session?.session_id) {
      lastSample.current.set(session.session_id, {
        position: video.currentTime,
        duration: video.duration || session.duration_sec || 0,
      });
    }
    setCurrentTime(video.currentTime);
    setBuffered(video.buffered?.length ? video.buffered.end(video.buffered.length - 1) : 0);
    if (!duration && Number.isFinite(video.duration)) setDuration(video.duration);

    const creditsAt = session?.credits_start_sec > 0
      ? session.credits_start_sec
      : Math.max(0, (video.duration || 0) - 30);
    if (session?.next_episode && creditsAt > 0 && video.currentTime >= creditsAt && !nextPrompt) {
      setNextPrompt(session.next_episode);
      setCountdown(10);
    }
  };

  // Next-episode countdown: autoplay only when the profile allows it.
  useEffect(() => {
    if (!nextPrompt) return undefined;
    if (session?.autoplay_next === false) return undefined;
    if (stillWatching) return undefined;
    if (countdown <= 0) {
      playNext(true);
      return undefined;
    }
    const timer = setTimeout(() => setCountdown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown, nextPrompt, session?.autoplay_next, stillWatching]);

  const playNext = (automatic = false) => {
    const next = nextPrompt ?? session?.next_episode;
    if (!next) return;
    autoplayCount.current = automatic ? autoplayCount.current + 1 : 0;
    const limit = Number(session?.settings?.still_watching_after_episodes) || 3;
    if (automatic && autoplayCount.current >= limit) {
      videoRefEl.current?.pause();
      setStillWatching(true);
      setNextPrompt(null);
      return;
    }
    startedFor.current = "";
    setNextPrompt(null);
    setEpisodeId(next.episode_id);
    start(next.episode_id);
  };

  const finishResume = (position) => {
    const video = videoRefEl.current;
    resumedRef.current = true;
    setResumeAsked(true);
    if (video) {
      video.currentTime = Math.max(0, position);
      video.play().catch(() => {
      video.muted = true;
      setMuted(true);
      video.play().catch(() => {});
    });
    }
  };

  // The first loaded metadata applies the resume position (or starts at 0).
  const onLoadedMetadata = () => {
    const video = videoRefEl.current;
    if (!video) return;
    setDuration(video.duration || session?.duration_sec || 0);
    if (resumedRef.current) return;
    if (resumeAt > 30) {
      video.pause();
      setResumeAsked(true);
      return;
    }
    resumedRef.current = true;
    video.play().catch(() => {
      video.muted = true;
      setMuted(true);
      video.play().catch(() => {});
    });
  };

  /* -------------------------------- controls ----------------------------- */
  const togglePlay = () => {
    const video = videoRefEl.current;
    if (!video) return;
    autoplayCount.current = 0;
    if (video.paused) video.play().catch(() => {
      video.muted = true;
      setMuted(true);
      video.play().catch(() => {});
    });
    else video.pause();
    setControlsVisible(true);
  };

  const seek = (seconds) => {
    const video = videoRefEl.current;
    if (!video) return;
    autoplayCount.current = 0;
    const total = video.duration || duration || 0;
    video.currentTime = Math.min(Math.max(0, seconds), Math.max(0, total - 0.5));
    setCurrentTime(video.currentTime);
  };

  const setVolumeTo = (value) => {
    const video = videoRefEl.current;
    if (!video) return;
    video.volume = value;
    video.muted = value === 0;
    setVolume(value);
    setMuted(value === 0);
  };

  const toggleMute = () => {
    const video = videoRefEl.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  };

  const setRateTo = (value) => {
    const video = videoRefEl.current;
    if (!video) return;
    video.playbackRate = value;
    setRate(value);
  };

  const toggleFullscreen = async () => {
    const node = containerRef.current;
    if (!node) return;
    try {
      if (!document.fullscreenElement) {
        await node.requestFullscreen();
        try {
          await screen.orientation?.lock?.("landscape");
        } catch {
          /* not supported on this browser */
        }
      } else {
        await document.exitFullscreen();
      }
    } catch {
      /* fullscreen refused */
    }
  };

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Controls hide after three seconds of stillness.
  useEffect(() => {
    if (!playing || resumeAsked && resumeAt > 30) return undefined;
    setControlsVisible(true);
    const timer = setTimeout(() => setControlsVisible(false), 3000);
    return () => clearTimeout(timer);
  }, [playing, currentTime > 0, resumeAt, resumeAsked]);

  // Pointer movement shows the controls and restarts the hide timer while playing.
  const idleTimer = useRef(null);
  useEffect(() => () => clearTimeout(idleTimer.current), []);
  const nudgeControls = () => {
    setControlsVisible(true);
    clearTimeout(idleTimer.current);
    if (!playing) return;
    idleTimer.current = setTimeout(() => setControlsVisible(false), 3000);
  };

  const onKeyDown = (event) => {
    const video = videoRefEl.current;
    if (!video) return;
    const key = event.key.toLowerCase();
    if (key === " " || key === "k") {
      event.preventDefault();
      togglePlay();
    } else if (event.key === "ArrowRight") seek(video.currentTime + 10);
    else if (event.key === "ArrowLeft") seek(video.currentTime - 10);
    else if (event.key === "ArrowUp") {
      event.preventDefault();
      setVolumeTo(Math.min(1, video.volume + 0.1));
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setVolumeTo(Math.max(0, video.volume - 0.1));
    } else if (key === "f") toggleFullscreen();
    else if (key === "m") toggleMute();
    else if (key === "c") {
      const next = activeSubtitle ? "" : (session?.subtitles ?? [])[0]?.id ?? "";
      setActiveSubtitle(next);
    }
    setControlsVisible(true);
  };

  // One listener for the whole page, always calling the latest handler.
  const keyHandler = useRef(onKeyDown);
  keyHandler.current = onKeyDown;
  useEffect(() => {
    const handleGlobalKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (["input", "textarea", "select"].includes(e.target?.tagName?.toLowerCase())) return;
      // A focused button already answers Space itself.
      if (e.key === " " && e.target?.closest?.("button")) return;
      keyHandler.current(e);
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  const back = () => {
    const id = session?.session_id;
    const sample = id ? lastSample.current.get(id) : null;
    if (id && sample) {
      playbackService
        .stop({ sessionId: id, positionSec: sample.position, durationSec: sample.duration })
        .catch(() => {});
    }
    if (title?.slug) navigate({ to: "/title/$slug", params: { slug: title.slug } });
    else navigate({ to: "/" });
  };

  /* -------------------------------- render ------------------------------- */
  if (titleQuery.isError && !error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black p-6">
        <PlayerErrorOverlay
          code={titleQuery.error?.message || "not_found"}
          message={titleQuery.error?.message}
          onBack={() => navigate({ to: "/" })}
        />
      </div>
    );
  }

  const inIntro =
    session?.intro_end_sec > 0 &&
    currentTime >= (session?.intro_start_sec ?? 0) &&
    currentTime < session.intro_end_sec;

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      onMouseMove={nudgeControls}
      onTouchStart={() => setControlsVisible((value) => !value)}
      className={cn(
        "relative min-h-screen w-full select-none bg-black text-ink outline-none",
        // Hide the pointer while watching, like any cinema-style player.
        playing && !controlsVisible && "cursor-none",
      )}
    >
      <div className="absolute inset-0">
        <video
          ref={videoRefEl}
          className="h-full w-full bg-black object-contain"
          playsInline
          preload="auto"
          onLoadedMetadata={onLoadedMetadata}
          onTimeUpdate={onTime}
          onProgress={onTime}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            if (session?.next_episode) setNextPrompt(session.next_episode);
          }}
          onError={() => {
            if (!session) return;
            setError({ code: "stream", reason: "stream", message: t("player.error_stream") });
            report("stream", videoRefEl.current?.error?.message ?? "");
          }}
        >
          {(session?.subtitles ?? []).map((track) => (
            <track
              key={track.id}
              kind="subtitles"
              srcLang={track.language_code}
              label={String(track.language_code).toUpperCase()}
              src={track.url}
            />
          ))}
        </video>
      </div>

      <div
        className={cn(
          "absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 bg-gradient-to-b from-black/90 via-black/50 to-transparent p-3 pb-10 transition-opacity duration-250 sm:p-6 sm:pb-14",
          // The top bar fades with the controls once playback is running.
          session && !busy && !controlsVisible ? "pointer-events-none opacity-0" : "opacity-100",
        )}
      >
        <div className="min-w-0 flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => {
              if (window.history.length > 1) {
                window.history.back();
              } else {
                navigate({ to: "/movies" });
              }
            }}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition hover:border-brand/60 hover:text-brand active:scale-95"
            aria-label="Back to browse"
          >
            <ArrowLeft className="h-5 w-5 rtl:rotate-180" />
          </button>
          <div className="min-w-0">
            <p className="truncate font-display text-[16px] font-bold text-ink sm:text-[18px]">{title?.name ?? ""}</p>
            {session?.episode ? (
              <p className="truncate text-[12px] text-ink-muted">
                {`S${1}:E${session.episode.number}`} · {session.episode.name}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {session?.is_simulated ? (<Badge variant="neutral" className="bg-black/60">{t("player.simulated_stream")}</Badge>) : null}
        </div>
      </div>

      {busy ? (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70">
          <Spinner size={28} label={t("player.starting")} />
        </div>
      ) : null}

      {!busy && resumeAsked && resumeAt > 30 && !resumedRef.current ? (
        <ResumePrompt
          position={resumeAt}
          onResume={() => finishResume(resumeAt)}
          onRestart={() => finishResume(0)}
        />
      ) : null}

      {inIntro && !nextPrompt ? <SkipIntroButton onClick={() => seek(session.intro_end_sec)} /> : null}

      {nextPrompt && !stillWatching ? (
        <NextEpisodePrompt
          episode={nextPrompt}
          autoplay={session?.autoplay_next !== false}
          secondsLeft={countdown}
          onPlayNow={() => playNext(false)}
          onDismiss={() => setNextPrompt(null)}
        />
      ) : null}

      {stillWatching ? <StillWatchingPrompt onContinue={() => { autoplayCount.current = 0; setStillWatching(false); playNext(true); }} /> : null}

      {error?.code === "too_many_streams" ? (
        <StreamsBlockedOverlay
          sessions={error.sessions ?? []}
          maxStreams={error.maxStreams ?? 1}
          busy={busy}
          onEnd={async (id) => {
            setBusy(true);
            await playbackService.endOtherSession(id).catch(() => {});
            startedFor.current = "";
            await start(episodeId);
          }}
          onBack={back}
        />
      ) : error?.code === "account_suspended" ? (
        <SuspendedAccountOverlay onBack={back} />
      ) : error ? (
        <PlayerErrorOverlay
          code={error.code}
          message={
            error.code === "plan" ? t("discovery.upgrade_to_watch") : reasonText(error.reason ?? error.code)
          }
          releaseDate={error.details?.release_date ?? title?.release_date}
          onRetry={() => {
            startedFor.current = "";
            start(episodeId);
          }}
          onBack={back}
        />
      ) : null}

      {session && !busy ? (
        <div className={cn("transition-opacity duration-250", controlsVisible ? "opacity-100" : "pointer-events-none opacity-0")}>
          <PlayerControls
            title={title?.name ?? ""}
            subtitle={session.episode ? `${t("player.episode")} ${session.episode.number}` : ""}
            playing={playing}
            currentTime={currentTime}
            duration={duration || session.duration_sec || 0}
            buffered={buffered}
            onTogglePlay={togglePlay}
            onSeek={seek}
            onSkip={(delta) => seek((videoRefEl.current?.currentTime ?? 0) + delta)}
            volume={volume}
            muted={muted}
            onVolume={setVolumeTo}
            onToggleMute={toggleMute}
            rate={rate}
            onRate={setRateTo}
            subtitles={session.subtitles ?? []}
            activeSubtitle={activeSubtitle}
            onSubtitle={setActiveSubtitle}
            audioTracks={player.audioTracks ?? session.audio_tracks.map((row) => ({ name: row.label }))}
            activeAudio={activeAudio >= 0 ? activeAudio : player.audioIndex}
            onAudio={(index) => {
              setActiveAudio(index);
              player.setAudio(index);
            }}
            levels={player.levels}
            level={player.level}
            onLevel={player.setQuality}
            isFullscreen={isFullscreen}
            onToggleFullscreen={toggleFullscreen}
            onBack={back}
          />
        </div>
      ) : null}

      <span className="sr-only" aria-live="polite">
        {formatClock(currentTime)}
      </span>
    </div>
  );
}

export default WatchPage;