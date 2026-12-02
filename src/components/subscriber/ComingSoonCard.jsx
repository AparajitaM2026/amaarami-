import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Info } from "lucide-react";
import { MaturityBadge } from "@/components/subscriber/MaturityBadge";
import { ReminderButton } from "@/components/subscriber/ReminderButton";
import { TrailerModal } from "@/components/subscriber/TrailerModal";
import { Button } from "@/components/ui/DsButton";
import { Image } from "@/components/ui/image";
import { formatComingLabel } from "@/domain/dates";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/**
 * A coming-soon title: artwork, release date and "Remind me" instead of Play.
 * The title itself is never playable from here — only its detail page.
 */
export function ComingSoonCard({ item }) {
  const [trailerOpen, setTrailerOpen] = useState(false);
  const art = item.landscape_url || item.backdrop_url || item.poster_url || "";
  const label = item.release_date
    ? t("discovery.coming_on", { date: formatComingLabel(item.release_date) })
    : t("discovery.tab_coming_soon");

  return (
    <article className="overflow-hidden rounded-card border border-line bg-surface">
      <Link to="/title/$slug" params={{ slug: item.slug }} className="block">
        <div
          className={cn(
            "relative w-full overflow-hidden bg-surface-elevated",
            (item.landscape_url || item.backdrop_url) ? "aspect-video" : "aspect-[2/3]",
          )}
        >
          {art ? (
            <Image src={art} alt="" fittingType="fill" className="h-full w-full object-cover" />
          ) : null}
          <span className="absolute start-2 top-2 rounded-full bg-brand px-2 py-0.5 text-[12px] font-semibold text-brand-on">
            {label}
          </span>
        </div>
      </Link>

      <div className="space-y-2 p-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="font-display text-[15px] font-semibold text-ink">{item.name}</h3>
          <MaturityBadge rating={item.maturity_code} />
        </div>

        {item.genres?.length ? (
          <p className="text-[12px] text-ink-subtle">{item.genres.join(" · ")}</p>
        ) : null}

        {item.synopsis ? (
          <p className="clamp-2 text-[13px] leading-relaxed text-ink-muted">{item.synopsis}</p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <ReminderButton titleId={item.title_id} className="rounded-full" />

          <Link
            to="/title/$slug"
            params={{ slug: item.slug }}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface-elevated px-3 text-sm font-medium text-ink transition-colors duration-150 hover:bg-white/10 hover:border-white/25"
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
            {t("common.more_info")}
          </Link>

          {item.trailer_url ? (
            <Button variant="ghost" size="sm" className="rounded-full" onClick={() => setTrailerOpen(true)}>
              {t("discovery.trailer")}
            </Button>
          ) : null}
        </div>
      </div>

      {item.trailer_url ? (
        <TrailerModal
          open={trailerOpen}
          onOpenChange={setTrailerOpen}
          url={item.trailer_url}
          title={item.name}
        />
      ) : null}
    </article>
  );
}

export default ComingSoonCard;