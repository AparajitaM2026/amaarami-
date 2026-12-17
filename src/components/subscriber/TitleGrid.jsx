import { useNavigate } from "@tanstack/react-router";
import { PosterCard } from "@/components/subscriber/PosterCard";
import { useDiscoveryContext } from "@/hooks/useDiscoveryContext";
import { useRatings, useWatchlist } from "@/hooks/useEngagement";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** A responsive grid of real catalogue cards, with My List and ratings wired. */
export function TitleGrid({ items = [], landscape = false, className }) {
  const navigate = useNavigate();
  const { profileId, country } = useDiscoveryContext();
  const watchlist = useWatchlist(profileId, country);
  const ratings = useRatings(profileId);
  const open = (item) => navigate({ to: "/title/$slug", params: { slug: item.slug } });

  return (
    <div
      className={cn(
        landscape
          ? "grid grid-cols-1 gap-x-4 gap-y-7 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
          : "grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6",
        className,
      )}
    >
      {items.map((item) => (
        <PosterCard
          key={item.title_id}
          title={item.name}
          slug={item.slug}
          year={item.year}
          maturity={item.maturity_code}
          imageUrl={landscape ? item.backdrop_url || item.poster_url : item.poster_url}
          backdropUrl={item.backdrop_url}
          trailerUrl={item.trailer_url}
          landscape={landscape}
          badge={
            item.badges?.rank
              ? `#${item.badges.rank}`
              : item.badges?.is_new
                ? t("common.new")
                : ""
          }
          locked={item.is_locked}
          releaseDate={item.is_upcoming ? item.release_date : ""}
          inMyList={watchlist.inList(item.title_id)}
          onToggleList={() => watchlist.mutation.mutate(item.title_id)}
          ratingValue={ratings.valueFor(item.title_id)}
          onRate={(value) => ratings.mutation.mutate({ titleId: item.title_id, value })}
          onPlay={() => open(item)}
          className="w-full"
        />
      ))}
    </div>
  );
}

export default TitleGrid;
