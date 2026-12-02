import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ChevronDown, ChevronUp, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { Select } from "@/components/ui/DsFields";
import { Badge } from "@/components/ui/DsBadge";
import { useActiveProfile } from "@/components/profile/ActiveProfileContext";
import { LiveChannelStrip } from "@/components/subscriber/live/LiveChannelStrip";
import { useLivePlayback } from "@/components/subscriber/live/useLivePlayback";
import { liveService } from "@/services/liveService";
import { getDeviceKey } from "@/lib/deviceKey";
import { getLanguage, t } from "@/i18n";
import { brand } from "@/config/brand";

const ERROR_KEYS = {
  SIGN_IN_REQUIRED: "live.error.sign_in",
  ACCOUNT_SUSPENDED: "live.error.suspended",
  UPGRADE_REQUIRED: "live.error.upgrade",
  CHANNEL_UNAVAILABLE: "live.error.unavailable",
  NOT_AVAILABLE_IN_REGION: "live.error.region",
  PROFILE_RESTRICTED: "live.error.profile",
  STREAM_LIMIT: "live.error.stream_limit",
  UNSUPPORTED: "live.error.cannot_play",
  STREAM_UNAVAILABLE: "live.error.cannot_play",
  PROFILE_REQUIRED: "live.error.choose_profile",
};

/** Every live_playbackStart code has one panel; none of them is a dead end. */
function ErrorBlock({ error, onRetry, onStopOther, stopping, slug }) {
  const code = error?.code ?? "";
  const sessions = Array.isArray(error?.details?.sessions) ? error.details.sessions : [];

  if (code === "ACCOUNT_SUSPENDED") {
    return (
      <div className="rounded-card border border-danger/40 bg-danger/10 p-6 text-center">
        <h2 className="font-display text-d4 text-ink">{t(ERROR_KEYS[code])}</h2>
        <p className="mt-2 text-sm text-ink-muted">{t("live.error.suspended_hint")}</p>
        <Link to="/help/contact" className="mt-4 inline-block text-sm text-brand underline">
          {t("live.error.contact_support")}
        </Link>
      </div>
    );
  }

  if (code === "STREAM_LIMIT") {
    return (
      <div className="rounded-card border border-warning/40 bg-warning/10 p-6">
        <h2 className="font-display text-d4 text-ink">{t(ERROR_KEYS[code])}</h2>
        <p className="mt-2 text-sm text-ink-muted">{t("live.error.stream_limit_hint")}</p>
        <ul className="mt-3 divide-y divide-line/60">
          {sessions.map((session) => (
            <li key={session.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="text-ink-muted">
                {session.device_name || session.platform || t("live.error.another_device")}
              </span>
              <Button size="sm" variant="secondary" loading={stopping} onClick={() => onStopOther(session.id)}>
                {t("live.error.stop_stream")}
              </Button>
            </li>
          ))}
        </ul>
        <Button className="mt-3" size="sm" onClick={onRetry}>
          {t("live.error.try_again")}
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-card border border-line bg-surface p-6 text-center">
      <h2 className="font-display text-d4 text-ink">{t(ERROR_KEYS[code] ?? "live.error.unavailable")}</h2>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <Button variant="secondary" onClick={onRetry}>
          {t("live.error.try_again")}
        </Button>
        <Link to="/live" className="text-sm text-brand underline">
          {t("live.error.other_channels")}
        </Link>
        {code === "UPGRADE_REQUIRED" ? (
          <Link to="/plans" className="text-sm text-brand underline">
            {t("live.upgrade_to_watch")}
          </Link>
        ) : null}
        {code === "PROFILE_REQUIRED" ? (
          <Link
            to="/profiles"
            search={{ next: `/live/${slug}` }}
            className="text-sm text-brand underline"
          >
            {t("live.error.choose_profile")}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

/**
 * /live/:slug — the player.
 *
 * Autoplays muted (browsers demand it), keeps a 30 s heartbeat so a live session
 * holds a stream slot, and ends the session on leave. The backup URL is tried
 * once, then the channel is reported unavailable.
 */
export function LivePlayerPage({ slug }) {
  const navigate = useNavigate();
  const { activeProfile, isLoading: profileLoading } = useActiveProfile();
  const videoRef = useRef(null);
  const [playback, setPlayback] = useState({ status: "loading", data: null, error: null });
  const [backupTried, setBackupTried] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [atEdge, setAtEdge] = useState(true);
  const [stopping, setStopping] = useState(false);
  const locale = getLanguage() || "en";

  const guide = useQuery({
    queryKey: ["live", "guide", activeProfile?.id ?? ""],
    queryFn: () => liveService.guide({ profile_id: activeProfile?.id }),
    staleTime: 60000,
  });
  const channels = guide.data?.channels ?? [];
  const index = channels.findIndex((row) => row.slug === slug);
  const channel = playback.data?.channel ?? channels[index] ?? null;

  useEffect(() => {
    setBackupTried(false);
  }, [slug]);

  // The route's server title cannot know the channel yet; name it once it resolves.
  useEffect(() => {
    if (typeof document === "undefined" || !channel?.name) return;
    document.title = `${channel.name} · ${brand.app_name}`;
  }, [channel?.name]);

  useEffect(() => {
    let cancelled = false;
    setPlayback({ status: "loading", data: null, error: null });
    (async () => {
      // The shared profile context resolves after hydration: deciding "no profile"
      // before it settles is what made this page ask for one that was active.
      if (profileLoading) return;
      if (!activeProfile?.id) {
        if (!cancelled) setPlayback({ status: "error", data: null, error: { code: "PROFILE_REQUIRED" } });
        return;
      }
      try {
        const data = await liveService.start({
          slug,
          profile_id: activeProfile.id,
          device_key: getDeviceKey(),
          use_backup: backupTried,
        });
        if (!cancelled) setPlayback({ status: "ready", data, error: null });
      } catch (error) {
        if (!cancelled) {
          setPlayback({
            status: "error",
            data: null,
            error: { code: error?.code, message: error?.message, details: error?.details },
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, activeProfile?.id, profileLoading, backupTried, reloadKey]);

  const sessionId = playback.data?.session_id;

  useEffect(() => {
    if (!sessionId) return undefined;
    const timer = setInterval(() => {
      liveService.heartbeat(sessionId);
    }, 30000);
    return () => {
      clearInterval(timer);
      liveService.stop(sessionId);
    };
  }, [sessionId]);

  const retryWithBackup = useCallback(() => {
    if (!backupTried && playback.data?.stream?.backup_available) {
      setBackupTried(true);
      return;
    }
    setPlayback((previous) => ({ ...previous, status: "error", error: { code: "STREAM_UNAVAILABLE" } }));
  }, [backupTried, playback.data]);

  const { levels, currentLevel, selectLevel, goLive } = useLivePlayback({
    url: playback.data?.stream?.url ?? "",
    videoRef,
    onFatal: (kind) => {
      if (kind === "unsupported") {
        setPlayback((previous) => ({ ...previous, status: "error", error: { code: "UNSUPPORTED" } }));
        return;
      }
      retryWithBackup();
    },
  });

  const streamUrl = playback.data?.stream?.url;
  useEffect(() => {
    const video = videoRef.current;
    if (!video || playback.status !== "ready") return;
    video.muted = true;
    video.play?.().catch(() => {});
  }, [playback.status, streamUrl, reloadKey]);

  const onTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;
    const ranges = video.seekable;
    if (!ranges || !ranges.length) {
      setAtEdge(true);
      return;
    }
    setAtEdge(ranges.end(ranges.length - 1) - video.currentTime < 12);
  };

  const unmute = () => {
    const video = videoRef.current;
    if (video) video.muted = false;
    setMuted(false);
  };

  const jump = useCallback(
    (delta) => {
      if (index < 0 || channels.length < 2) return;
      const next = channels[(index + delta + channels.length) % channels.length];
      if (next) navigate({ to: "/live/$slug", params: { slug: next.slug } });
    },
    [channels, index, navigate],
  );

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "ArrowUp") {
        event.preventDefault();
        jump(-1);
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        jump(1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [jump]);

  const retry = () => {
    setBackupTried(false);
    setReloadKey((value) => value + 1);
  };

  const stopOther = async (id) => {
    setStopping(true);
    try {
      await liveService.endOtherSession(id);
      retry();
    } finally {
      setStopping(false);
    }
  };

  // What's on: the playback response carries it, and while that is in flight the
  // guide row for this channel already has the same now/next.
  const now = playback.data?.now ?? channel?.now ?? null;
  const next = playback.data?.next ?? channel?.next ?? null;

  const qualityOptions = [
    { value: "-1", label: t("live.quality.auto") },
    ...levels.map((level) => ({ value: String(level.index), label: level.label })),
  ];

  return (
    <div className="page-top page-x pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/live" className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t("live.guide.title")}
        </Link>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => jump(-1)} aria-label={t("live.switch.previous")}>
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => jump(1)} aria-label={t("live.switch.next")}>
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="mt-3 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <div dir="ltr" className="relative aspect-video w-full overflow-hidden rounded-card bg-black">
            {playback.status === "ready" ? (
              <video
                ref={videoRef}
                className="h-full w-full"
                playsInline
                muted
                autoPlay
                controls={false}
                onTimeUpdate={onTimeUpdate}
                onPlay={() => setPaused(false)}
                onPause={() => setPaused(true)}
              />
            ) : null}

            {playback.status === "ready" ? (
              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-3">
                <span className="flex items-center gap-2">
                  <Badge variant={atEdge ? "danger" : "warning"}>{atEdge ? t("live.live") : t("live.behind_live")}</Badge>
                  {channel?.is_test ? (
                    <span className="rounded-full bg-dev px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-brand-on">
                      {t("live.test_badge")}
                    </span>
                  ) : null}
                </span>
                <span className="pointer-events-auto flex items-center gap-2">
                  {muted ? (
                    <Button size="sm" onClick={unmute}>
                      <VolumeX className="h-4 w-4" aria-hidden="true" />
                      {t("live.tap_to_unmute")}
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-label={t("live.mute")}
                      onClick={() => {
                        const video = videoRef.current;
                        if (video) video.muted = true;
                        setMuted(true);
                      }}
                    >
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  )}
                </span>
              </div>
            ) : null}

            {paused && playback.status === "ready" ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/60">
                <p className="text-sm text-ink">{t("live.behind_live")}</p>
                <Button onClick={goLive}>{t("live.go_to_live")}</Button>
              </div>
            ) : null}

            {playback.status === "loading" ? (
              <div className="absolute inset-0 flex items-center justify-center text-sm text-ink-muted">
                {t("live.tuning_in")}
              </div>
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="truncate font-display text-d4 text-ink">{channel?.name ?? t("live.guide.title")}</h1>
              <p className="text-[12px] text-ink-subtle">
                {channel ? t(`live.category.${channel.category}`) : ""}
                {paused && !atEdge ? ` · ${t("live.behind_live")}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {paused ? (
                <Button size="sm" variant="secondary" onClick={goLive}>
                  {t("live.go_to_live")}
                </Button>
              ) : null}
              {levels.length ? (
                <div className="w-40">
                  <Select
                    ariaLabel={t("live.quality.label")}
                    value={String(currentLevel)}
                    onValueChange={(value) => selectLevel(Number(value))}
                    options={qualityOptions}
                  />
                </div>
              ) : null}
            </div>
          </div>

          {channels.length > 1 ? (
            <div className="mt-5">
              <LiveChannelStrip
                className="-mx-4 sm:-mx-8 md:-mx-14"
                title={t("live.switch.title")}
                channels={channels}
                currentSlug={slug}
              />
            </div>
          ) : null}

          {playback.status === "error" ? (
            <div className="mt-4">
              <ErrorBlock
                error={playback.error}
                onRetry={retry}
                onStopOther={stopOther}
                stopping={stopping}
                slug={slug}
              />
            </div>
          ) : null}
        </div>

        <aside className="grid content-start gap-4">
          <div className="rounded-card border border-line bg-surface p-4">
            <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-ink-subtle">{t("live.now")}</p>
            <p className="mt-1 text-sm text-ink">{now?.title || t("live.guide.live_programming")}</p>
            <p className="keep-ltr text-[12px] text-ink-subtle">
              {now
                ? `${new Date(now.start_at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })} – ${new Date(now.end_at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}`
                : ""}
            </p>
            <p className="mt-4 text-[12px] font-medium uppercase tracking-[0.06em] text-ink-subtle">{t("live.next")}</p>
            <p className="mt-1 text-sm text-ink-muted">{next?.title || "—"}</p>
            <p className="keep-ltr text-[12px] text-ink-subtle">
              {next
                ? new Date(next.start_at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
                : ""}
            </p>
          </div>

          {channels.length > 1 ? (
            <div className="rounded-card border border-line bg-surface p-4">
              <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-ink-subtle">{t("live.switch.title")}</p>
              <ul className="mt-2 grid gap-1">
                {channels
                  .filter((row) => row.access === "playable")
                  .map((row) => (
                    <li key={row.id}>
                      <Link
                        to="/live/$slug"
                        params={{ slug: row.slug }}
                        className={`block truncate rounded-field px-2 py-1.5 text-sm ${
                          row.slug === slug ? "bg-white/10 text-ink" : "text-ink-muted hover:bg-white/5 hover:text-ink"
                        }`}
                      >
                        {row.name}
                      </Link>
                    </li>
                  ))}
              </ul>
              <p className="mt-2 hidden text-[12px] text-ink-subtle lg:block">{t("live.switch.hint")}</p>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

export default LivePlayerPage;