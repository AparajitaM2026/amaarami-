import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { FREE_ACCESS } from "@/config/access";
import { ContentRow } from "@/components/subscriber/ContentRow";
import { LiveChannelTile } from "@/components/subscriber/live/LiveChannelTile";
import { t } from "@/i18n";

/**
 * The channel logo strip — the same tiles on the home page, at the top of the
 * guide and under the player. A playable channel opens the player; any other
 * opens the same message /live shows (sign up or upgrade).
 */
export function LiveChannelStrip({ title, channels = [], currentSlug = "", seeAll = false, className }) {
  const navigate = useNavigate();
  if (!channels.length) return null;

  const open = (item) => {
    if (!FREE_ACCESS && item.access && item.access !== "playable") {
      navigate({ to: item.access === "subscribe" ? "/signup" : "/plans" });
      return;
    }
    navigate({ to: "/live/$slug", params: { slug: item.slug } });
  };

  return (
    <ContentRow title={title} className={className}>
      {channels.map((item) => (
        <LiveChannelTile
          key={item.channel_id ?? item.slug ?? item.id}
          item={item}
          current={Boolean(currentSlug) && item.slug === currentSlug}
          onOpen={() => open(item)}
        />
      ))}

      {seeAll ? (
        <Link
          to="/live"
          className="group/tile w-[76px] shrink-0 snap-item sm:w-[88px] md:w-[112px]"
        >
          <span className="flex aspect-square items-center justify-center rounded-2xl border border-dashed border-line bg-surface/60 text-ink-muted transition-colors duration-150 group-hover/tile:border-brand/60 group-hover/tile:text-ink">
            <ArrowRight className="h-5 w-5 rtl:rotate-180" aria-hidden="true" />
          </span>
          <span className="mt-1.5 block truncate text-[12px] font-medium text-ink-muted">
            {t("live.channel_row.see_all")}
          </span>
        </Link>
      ) : null}
    </ContentRow>
  );
}

export default LiveChannelStrip;