import { useRef, useState } from "react";
import {
  ArrowLeft,
  AudioLines,
  Check,
  FastForward,
  Gauge,
  Maximize,
  Minimize,
  Pause,
  Play,
  Rewind,
  Subtitles,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/DsButton";
import { formatClock } from "@/domain/dates";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

const barButton =
  "inline-flex h-9 items-center gap-1.5 rounded-field px-2 text-[13px] text-ink transition-colors duration-150 hover:bg-white/10";

function Menu({ icon: Icon, label, children, disabled }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={label}
        disabled={disabled}
        className={cn(barButton, "disabled:opacity-40")}
      >
        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="end" className="w-56 border-line bg-surface-elevated text-ink">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Choice({ selected, children, onClick }) {
  return (
    <DropdownMenuItem className="flex items-center justify-between gap-2 text-sm focus:bg-white/10" onClick={onClick}>
      <span>{children}</span>
      {selected ? <Check className="h-3.5 w-3.5 text-brand" aria-hidden="true" /> : null}
    </DropdownMenuItem>
  );
}

/** The player's control bar: seek, transport, volume, menus, fullscreen. */
export function PlayerControls({
  title,
  subtitle,
  playing,
  currentTime,
  duration,
  buffered,
  onTogglePlay,
  onSeek,
  onSkip,
  volume,
  muted,
  onVolume,
  onToggleMute,
  rate,
  onRate,
  subtitles = [],
  activeSubtitle,
  onSubtitle,
  audioTracks = [],
  activeAudio,
  onAudio,
  levels = [],
  level,
  onLevel,
  isFullscreen,
  onToggleFullscreen,
  onBack,
}) {
  const trackRef = useRef(null);
  const [hover, setHover] = useState(null);
  const percent = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedPercent = duration > 0 ? (buffered / duration) * 100 : 0;

  const seekFromEvent = (event) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || !duration) return 0;
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    return ratio * duration;
  };

  return (
    <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/95 via-black/60 to-transparent px-3 pb-3 pt-10 sm:px-5 sm:pb-4">
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={t("player.seek")}
        aria-valuemin={0}
        aria-valuemax={Math.round(duration) || 0}
        aria-valuenow={Math.round(currentTime)}
        onClick={(event) => onSeek(seekFromEvent(event))}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") onSeek(currentTime + 10);
          if (event.key === "ArrowLeft") onSeek(currentTime - 10);
        }}
        onMouseMove={(event) => setHover(seekFromEvent(event))}
        onMouseLeave={() => setHover(null)}
        className="group relative mb-3 h-4 cursor-pointer"
      >
        <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/25 transition-[height] duration-150 group-hover:h-1.5" />
        <span
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/40 transition-[height] duration-150 group-hover:h-1.5"
          style={{ width: `${bufferedPercent}%` }}
        />
        <span
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-brand shadow-[0_0_10px_rgba(245,180,0,0.6)] transition-[height] duration-150 group-hover:h-1.5"
          style={{ width: `${percent}%` }}
        />
        <span
          className="absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full border-2 border-white bg-brand opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
          style={{ insetInlineStart: `calc(${percent}% - 6px)` }}
        />
        {hover !== null ? (
          <span
            className="pointer-events-none absolute -top-8 -translate-x-1/2 rounded-md border border-white/10 bg-black/85 px-2 py-1 text-[12px] font-medium tabular-nums text-ink"
            style={{ insetInlineStart: `${duration ? (hover / duration) * 100 : 0}%` }}
          >
            {formatClock(hover)}
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-1 text-ink sm:gap-2">
        <IconButton label={t("player.back")} size="sm" className="rounded-full" onClick={onBack}>
          <ArrowLeft className="h-[18px] w-[18px]" aria-hidden="true" />
        </IconButton>

        <IconButton
          label={playing ? t("player.pause") : t("player.play")}
          size="sm"
          className="rounded-full"
          onClick={onTogglePlay}
        >
          {playing ? <Pause className="h-5 w-5 fill-current" aria-hidden="true" /> : <Play className="h-5 w-5 fill-current" aria-hidden="true" />}
        </IconButton>

        <IconButton label={t("player.back_10")} size="sm" className="hidden rounded-full sm:inline-flex" onClick={() => onSkip(-10)}>
          <Rewind className="h-[18px] w-[18px]" aria-hidden="true" />
        </IconButton>
        <IconButton label={t("player.forward_10")} size="sm" className="hidden rounded-full sm:inline-flex" onClick={() => onSkip(10)}>
          <FastForward className="h-[18px] w-[18px]" aria-hidden="true" />
        </IconButton>

        <div className="group flex items-center gap-1.5">
          <IconButton label={muted ? t("player.unmute") : t("player.mute")} size="sm" className="rounded-full" onClick={onToggleMute}>
            {muted || volume === 0 ? (
              <VolumeX className="h-[18px] w-[18px]" aria-hidden="true" />
            ) : (
              <Volume2 className="h-[18px] w-[18px]" aria-hidden="true" />
            )}
          </IconButton>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={muted ? 0 : volume}
            aria-label={t("player.volume")}
            onChange={(event) => onVolume(Number(event.target.value))}
            className="hidden h-1 w-20 cursor-pointer accent-brand sm:block"
          />
        </div>

        <div className="mx-1 min-w-0 flex-1 truncate text-[12px] text-ink-muted sm:text-[13px]">
          <span className="font-medium text-ink">{title}</span>
          {subtitle ? <span className="ms-2">{subtitle}</span> : null}
        </div>

        <span className="hidden text-[12px] tabular-nums text-ink-muted sm:inline">
          {formatClock(currentTime)} / {formatClock(duration)}
        </span>

        <Menu icon={Gauge} label={t("player.speed")}>
          {SPEEDS.map((value) => (
            <Choice key={value} selected={rate === value} onClick={() => onRate(value)}>
              {value}×
            </Choice>
          ))}
        </Menu>

        <Menu icon={Subtitles} label={t("player.subtitles")} disabled={!subtitles.length}>
          <Choice selected={!activeSubtitle} onClick={() => onSubtitle("")}>
            {t("player.subtitles_off")}
          </Choice>
          {subtitles.map((track) => (
            <Choice
              key={track.id}
              selected={activeSubtitle === track.id}
              onClick={() => onSubtitle(track.id)}
            >
              {String(track.language_code ?? "").toUpperCase()}
              {track.kind === "sdh" ? " SDH" : ""}
            </Choice>
          ))}
        </Menu>

        <Menu icon={AudioLines} label={t("player.audio")}>
          {audioTracks.length ? (
            audioTracks.map((track, index) => (
              <Choice key={`${track.id ?? index}`} selected={activeAudio === index} onClick={() => onAudio(index)}>
                {track.name || String(track.language_code ?? "").toUpperCase() || `${index + 1}`}
              </Choice>
            ))
          ) : (
            <DropdownMenuItem disabled className="text-sm opacity-60">
              {t("player.audio_default")}
            </DropdownMenuItem>
          )}
        </Menu>

        <Menu icon={Maximize} label={t("player.quality")} disabled={!levels.length}>
          <Choice selected={level === -1} onClick={() => onLevel(-1)}>
            {t("player.quality_auto")}
          </Choice>
          {levels.map((row) => (
            <Choice key={row.index} selected={level === row.index} onClick={() => onLevel(row.index)}>
              {row.height ? `${row.height}p` : t("player.quality_level", { number: row.index + 1 })}
            </Choice>
          ))}
        </Menu>

        <IconButton
          label={isFullscreen ? t("player.exit_fullscreen") : t("player.fullscreen")}
          size="sm"
          className="rounded-full"
          onClick={onToggleFullscreen}
        >
          {isFullscreen ? <Minimize className="h-[18px] w-[18px]" aria-hidden="true" /> : <Maximize className="h-[18px] w-[18px]" aria-hidden="true" />}
        </IconButton>
      </div>
    </div>
  );
}

export default PlayerControls;