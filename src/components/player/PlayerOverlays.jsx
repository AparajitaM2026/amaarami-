import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  CalendarClock,
  ChevronRight,
  Lock,
  MonitorPlay,
  ShieldAlert,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { formatClock, formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const SCRIM = "absolute inset-0 z-30 flex items-center justify-center bg-black/85 p-6 text-center";

/** A modal card in the middle of the player. */
function Card({ children, className = "" }) {
  return (
    <div className={`w-full max-w-lg rounded-modal border border-line bg-surface p-6 shadow-2xl ${className}`}>
      {children}
    </div>
  );
}

/** Save progress from 30 s in, before completion: resume or start over. */
export function ResumePrompt({ position, onResume, onRestart }) {
  return (
    <div className={SCRIM}>
      <Card>
        <p className="text-[13px] uppercase tracking-[0.08em] text-ink-subtle">{t("player.resume_title")}</p>
        <p className="mt-2 font-display text-[22px] font-semibold text-ink">
          {t("player.resume_at", { time: formatClock(position) })}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button onClick={onResume}>{t("player.resume")}</Button>
          <Button variant="secondary" onClick={onRestart}>
            {t("player.start_over")}
          </Button>
        </div>
      </Card>
    </div>
  );
}

/** Next episode at the credits, with a 10 s countdown. */
export function NextEpisodePrompt({ episode, autoplay, secondsLeft, onPlayNow, onDismiss }) {
  return (
    <div className={SCRIM}>
      <Card className="relative">
        <button
          type="button"
          aria-label={t("common.close")}
          onClick={onDismiss}
          className="absolute end-3 top-3 rounded-full p-1 text-ink-muted hover:bg-white/10"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
        <p className="text-[13px] uppercase tracking-[0.08em] text-ink-subtle">{t("player.next_episode")}</p>
        <p className="mt-2 font-display text-[20px] font-semibold text-ink">
          {episode.number}. {episode.name}
        </p>
        {autoplay ? (
          <p className="mt-1 text-sm text-ink-muted">
            {t("player.autoplay_in", { seconds: secondsLeft })}
          </p>
        ) : null}
        <div className="mt-5 flex justify-center">
          <Button onClick={onPlayNow}>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
            {t("player.play_now")}
          </Button>
        </div>
      </Card>
    </div>
  );
}

/** After several autoplayed episodes with nobody touching the controls. */
export function StillWatchingPrompt({ onContinue }) {
  return (
    <div className={SCRIM}>
      <Card>
        <p className="font-display text-[20px] font-semibold text-ink">{t("player.still_watching")}</p>
        <p className="mt-1 text-sm text-ink-muted">{t("player.still_watching_body")}</p>
        <div className="mt-5 flex justify-center">
          <Button onClick={onContinue}>{t("player.continue_watching")}</Button>
        </div>
      </Card>
    </div>
  );
}

/** The one error surface: message, code and Retry. */
export function PlayerErrorOverlay({ code, message, releaseDate, onRetry, onBack }) {
  const Icon = code === "upcoming" ? CalendarClock : code === "plan" ? Lock : AlertTriangle;
  return (
    <div className={SCRIM}>
      <Card>
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand/15 text-brand">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="mt-3 font-display text-[20px] font-semibold text-ink">
          {code === "upcoming" ? t("player.unavailable_upcoming") : t("player.error_title")}
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          {code === "upcoming" && releaseDate
            ? t("discovery.available_on", {
                date: formatLocal(releaseDate, { dateStyle: "long", timeStyle: null }),
              })
            : message}
        </p>
        <p className="mt-2 text-[12px] uppercase tracking-[0.08em] text-ink-subtle">{code}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {onRetry ? <Button onClick={onRetry}>{t("common.retry")}</Button> : null}
          <Button variant="secondary" onClick={onBack}>
            {t("player.back_to_title")}
          </Button>
        </div>
      </Card>
    </div>
  );
}

/** A suspended account cannot play: no retry, just the way back and whom to ask. */
export function SuspendedAccountOverlay({ onBack }) {
  return (
    <div className={SCRIM}>
      <Card>
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger/15 text-danger">
          <ShieldAlert className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="mt-3 font-display text-[20px] font-semibold text-ink">
          {t("player.suspended_title")}
        </p>
        <p className="mt-1 text-sm text-ink-muted">{t("player.suspended_body")}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button variant="secondary" onClick={onBack}>
            {t("player.back_to_title")}
          </Button>
          <Link
            to="/help/contact"
            className="inline-flex h-11 items-center justify-center rounded-field bg-brand px-5 text-sm font-medium text-brand-on transition-colors duration-150 hover:bg-brand-hover"
          >
            {t("help.contact.title")}
          </Link>
        </div>
      </Card>
    </div>
  );
}

/** Too many streams: name the other streams (profile, device, title) and offer to stop one. */
export function StreamsBlockedOverlay({ sessions = [], maxStreams = 1, onEnd, onBack, busy }) {
  return (
    <div className={SCRIM}>
      <Card>
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand/15 text-brand">
          <MonitorPlay className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="mt-3 font-display text-[20px] font-semibold text-ink">{t("player.too_many_title")}</p>
        <p className="mt-1 text-sm text-ink-muted">
          {t("player.too_many_body", { count: maxStreams })}
        </p>
        {sessions.length ? (
          <ul className="mt-4 space-y-2 text-start">
            {sessions.map((row) => (
              <li
                key={row.session_id}
                className="flex items-center justify-between gap-3 rounded-field border border-line bg-surface-elevated px-3 py-2"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium text-ink">
                    {row.profile_name || t("player.unknown_device")}
                  </span>
                  <span className="block truncate text-[12px] text-ink-muted">
                    {[row.device_name, row.title_name].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => onEnd(row.session_id)}>
                  {t("player.stop_playback_there")}
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-5 flex justify-center">
          <Button variant="ghost" onClick={onBack}>
            {t("common.back")}
          </Button>
        </div>
      </Card>
    </div>
  );
}

/** Skip intro inside the marked range. */
export function SkipIntroButton({ onClick }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 12_000);
    return () => clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="absolute bottom-24 end-4 z-20 inline-flex h-10 items-center rounded-field border border-white/25 bg-black/75 px-4 text-[13px] font-semibold text-ink backdrop-blur transition-colors hover:bg-black/90 sm:end-8"
    >
      {t("player.skip_intro")}
    </button>
  );
}

export default ResumePrompt;