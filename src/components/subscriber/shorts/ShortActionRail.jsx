import { Heart, ListPlus, MessageSquareText, Share2, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

function RailButton({ label, active, onClick, children, count }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active === undefined ? undefined : active}
      className="group/rail flex w-12 flex-col items-center gap-1 text-white"
    >
      <span
        className={cn(
          "flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/45 shadow-[0_4px_16px_rgba(0,0,0,0.4)] backdrop-blur-md transition-all duration-150 ease-out group-hover/rail:scale-110 group-hover/rail:bg-black/70 group-active/rail:scale-95",
          active && "border-brand/70 bg-brand/15 text-brand",
        )}
      >
        {children}
      </span>
      {count !== undefined && count !== null ? (
        <span className="text-[11px] font-medium tabular-nums">{count}</span>
      ) : null}
    </button>
  );
}

/** Like, share, My List, captions, mute — pinned to the end edge, mirrored in RTL. */
export function ShortActionRail({
  short,
  liked,
  likeCount,
  inList,
  muted,
  captionsOn,
  hasSubtitles,
  canShare,
  showList = true,
  onLike,
  onShare,
  onToggleList,
  onToggleCaptions,
  onToggleMute,
}) {
  return (
    <div className="absolute bottom-24 end-2 z-10 flex flex-col items-center gap-3 sm:bottom-28 sm:end-4">
      <RailButton
        label={liked ? t("shorts.unlike") : t("shorts.like")}
        active={liked}
        onClick={onLike}
        count={likeCount > 0 ? likeCount : undefined}
      >
        <Heart className={cn("h-5 w-5", liked && "fill-current")} aria-hidden="true" />
      </RailButton>

      {canShare ? (
        <RailButton label={t("shorts.share")} onClick={onShare}>
          <Share2 className="h-5 w-5" aria-hidden="true" />
        </RailButton>
      ) : null}

      {showList ? (
        <RailButton
          label={inList ? t("shorts.in_my_list") : t("shorts.add_to_list")}
          active={inList}
          onClick={onToggleList}
        >
          <ListPlus className="h-5 w-5" aria-hidden="true" />
        </RailButton>
      ) : null}

      {hasSubtitles ? (
        <RailButton
          label={t("shorts.captions")}
          active={captionsOn}
          onClick={onToggleCaptions}
        >
          <MessageSquareText className="h-5 w-5" aria-hidden="true" />
        </RailButton>
      ) : null}

      <RailButton label={muted ? t("shorts.sound_on") : t("shorts.sound_off")} onClick={onToggleMute}>
        {muted ? <VolumeX className="h-5 w-5" aria-hidden="true" /> : <Volume2 className="h-5 w-5" aria-hidden="true" />}
      </RailButton>
    </div>
  );
}

export default ShortActionRail;