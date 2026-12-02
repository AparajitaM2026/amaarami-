import { Link } from "@tanstack/react-router";
import { Play } from "lucide-react";
import { ArtworkPlaceholder } from "@/components/subscriber/ArtworkPlaceholder";
import { ProgressBar } from "@/components/subscriber/ProgressBar";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** 16:9 landscape card with an optional progress bar along the bottom. */
export function LandscapeCard({
  title,
  subtitle,
  slug,
  imageUrl,
  progress,
  badge,
  onPlay,
  className,
}) {
  return (
    <div className={cn("group/land shrink-0", className)}>
      <div className="relative aspect-video overflow-hidden rounded-lg bg-surface ring-1 ring-white/[0.06] transition-[box-shadow,transform] duration-250 ease-out group-hover/land:-translate-y-0.5 group-hover/land:shadow-[0_18px_40px_-12px_rgba(0,0,0,0.85)] group-hover/land:ring-brand/60">
        <div className="h-full w-full transition-transform duration-500 ease-out group-hover/land:scale-[1.04] [&_img]:h-full [&_img]:w-full [&_img]:object-cover">
          <ArtworkPlaceholder title={title} imageUrl={imageUrl} compact />
        </div>

        {/* Bottom wash so the progress bar and badge read over bright stills. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/70 to-transparent" />

        {badge ? (
          <span className="absolute start-2 top-2 z-[2] rounded-[4px] bg-black/65 px-1.5 py-[3px] text-[11px] font-semibold leading-none text-ink backdrop-blur-sm">
            {badge}
          </span>
        ) : null}

        {slug ? (
          <Link
            to="/title/$slug"
            params={{ slug }}
            aria-label={title}
            className="absolute inset-0 z-[1] rounded-lg"
          />
        ) : null}

        {onPlay ? (
          <button
            type="button"
            onClick={onPlay}
            aria-label={`${t("common.play")} ${title}`}
            className="absolute inset-0 z-[2] flex items-center justify-center bg-black/20 opacity-0 transition-opacity duration-150 ease-out group-hover/land:opacity-100 focus-visible:opacity-100"
          >
            <span className="flex h-12 w-12 scale-90 items-center justify-center rounded-full bg-brand text-brand-on shadow-[0_8px_24px_rgba(0,0,0,0.6)] transition-transform duration-250 ease-out group-hover/land:scale-100">
              <Play className="ms-0.5 h-5 w-5 fill-current" aria-hidden="true" />
            </span>
          </button>
        ) : null}

        {typeof progress === "number" ? (
          <ProgressBar
            value={progress}
            className="absolute bottom-0 start-0 end-0 z-[3] h-[3px] rounded-none bg-white/20"
            barClassName="rounded-none"
          />
        ) : null}
      </div>
      <div className="mt-2.5 px-0.5">
        <p className="clamp-2 text-[14px] font-semibold text-ink transition-colors duration-150 group-hover/land:text-brand">
          {title}
        </p>
        {subtitle ? <p className="mt-0.5 text-[12px] text-ink-subtle">{subtitle}</p> : null}
      </div>
    </div>
  );
}

export default LandscapeCard;
