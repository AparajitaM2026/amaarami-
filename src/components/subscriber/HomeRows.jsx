import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { CARD_WIDTH, ContentRow } from "@/components/subscriber/ContentRow";
import { ContinueWatchingCard } from "@/components/subscriber/ContinueWatchingCard";
import { LiveChannelStrip } from "@/components/subscriber/live/LiveChannelStrip";
import { LiveNowCard } from "@/components/subscriber/LiveNowCard";
import { PosterCard } from "@/components/subscriber/PosterCard";
import { ShortsRow } from "@/components/subscriber/ShortsRow";
import { Top10Card } from "@/components/subscriber/Top10Card";
import { useDiscoveryContext } from "@/hooks/useDiscoveryContext";
import { historyKey, useRatings, useWatchlist } from "@/hooks/useEngagement";
import { engagementService } from "@/services/engagementService";
import { t } from "@/i18n";

/** The home page rows, each rendered as its own kind of track. */
export function HomeRows({ rows = [] }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { profileId, country } = useDiscoveryContext();
  const watchlist = useWatchlist(profileId, country);
  const ratings = useRatings(profileId);

  const openTitle = (slug) => navigate({ to: "/title/$slug", params: { slug } });
  const play = (item) => navigate({ to: "/watch/$videoRef", params: { videoRef: item.title_id } });

  const removeFromRow = (item) => {
    engagementService
      .hideHistory({ profileId, titleId: item.title_id })
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ["catalog", "home"] });
        queryClient.invalidateQueries({ queryKey: historyKey(profileId) });
      })
      .catch(() => {});
  };

  const safeRows = Array.isArray(rows) ? rows : [];
  return (
    <div className="space-y-9 sm:space-y-12">
      {safeRows.map((row) => {
        const isContinue = row.row_type === "continue_watching";
        const isBecause = row.row_type === "because_you_watched";
        const heading =
          isBecause && row.because_of
            ? t("discovery.because_you_watched", { title: row.because_of })
            : row.name;
        const items = Array.isArray(row.items) ? row.items : [];

        if (isContinue) {
          return (
            <ContentRow key={row.id} title={heading} variant="landscape">
              {items.map((item) => (
                <ContinueWatchingCard
                  key={`${row.id}-${item.title_id}`}
                  item={item}
                  onPlay={() => play(item)}
                  onRemove={() => removeFromRow(item)}
                />
              ))}
            </ContentRow>
          );
        }

        
        

        if (row.row_type === "shorts") return null;

        if (row.row_type === "live_channels") return null;

        if (row.row_type === "live_now") return null;

        if (row.row_type === "top10") {
          return (
            <ContentRow key={row.id} title={heading} variant="top10">
              {items.slice(0, 10).map((item, index) => (
                <Top10Card
                  key={`${row.id}-${item.title_id}`}
                  rank={index + 1}
                  title={item.name}
                  slug={item.slug}
                  year={item.year}
                  maturity={item.maturity_code}
                  imageUrl={item.poster_url}
                  locked={item.is_locked}
                  releaseDate={item.is_upcoming ? item.release_date : ""}
                  inMyList={watchlist.inList(item.title_id)}
                  onToggleList={() => watchlist.mutation.mutate(item.title_id)}
                  ratingValue={ratings.valueFor(item.title_id)}
                  onRate={(value) => ratings.mutation.mutate({ titleId: item.title_id, value })}
                  onPlay={() => play(item)}
                  className={CARD_WIDTH.top10}
                />
              ))}
            </ContentRow>
          );
        }

        return (
          <ContentRow key={row.id} title={heading}>
            {items.map((item) => (
              <PosterCard
                key={`${row.id}-${item.title_id}`}
                title={item.name}
                slug={item.slug}
                year={item.year}
                maturity={item.maturity_code}
                imageUrl={item.poster_url}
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
                onPlay={() => play(item)}
                className={CARD_WIDTH.poster}
              />
            ))}
          </ContentRow>
        );
      })}
    </div>
  );
}

export default HomeRows;