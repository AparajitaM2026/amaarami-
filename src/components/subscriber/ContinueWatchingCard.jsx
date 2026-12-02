import { MoreHorizontal } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CARD_WIDTH } from "@/components/subscriber/ContentRow";
import { LandscapeCard } from "@/components/subscriber/LandscapeCard";
import { formatClock } from "@/domain/dates";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** A Continue Watching card: progress, episode label, time left and a ⋯ menu. */
export function ContinueWatchingCard({ item, onPlay, onRemove, className }) {
  const subtitle = [
    item.episode_label,
    item.time_left_min ? t("discovery.time_left_min", { count: item.time_left_min }) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className={cn(CARD_WIDTH.landscape, "group/cw relative shrink-0", className)}>
      <LandscapeCard
        title={item.name}
        subtitle={subtitle}
        slug={item.slug}
        imageUrl={item.landscape_url || item.poster_url}
        progress={Number(item.percent_watched)}
        badge={item.is_next_up ? t("discovery.next_episode") : item.episode_label}
        onPlay={onPlay}
      />

      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={t("common.more_actions")}
          className="absolute end-2 top-2 z-[5] inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/60 text-ink opacity-0 backdrop-blur-sm transition-opacity duration-150 hover:bg-black/90 focus-visible:opacity-100 group-hover/cw:opacity-100 data-[state=open]:opacity-100"
        >
          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52 rounded-modal border-white/10 bg-[#1e1e27]/95 p-1.5 text-ink shadow-[0_24px_60px_-12px_rgba(0,0,0,0.8)] backdrop-blur-xl">
          <DropdownMenuItem className="text-sm focus:bg-white/10" onClick={onRemove}>
            {t("discovery.remove_from_row")}
          </DropdownMenuItem>
          <DropdownMenuItem className="text-sm text-ink-muted focus:bg-white/10" disabled>
            {t("discovery.resume_at", { time: formatClock(item.position_sec) })}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export default ContinueWatchingCard;