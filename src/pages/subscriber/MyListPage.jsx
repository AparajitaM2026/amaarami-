import { List } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { PosterCard } from "@/components/subscriber/PosterCard";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { GridSkeleton } from "@/components/subscriber/CatalogSkeletons";
import { useDiscoveryContext } from "@/hooks/useDiscoveryContext";
import { useWatchlist } from "@/hooks/useEngagement";
import { t } from "@/i18n";

/** /my-list — the profile's saved titles, with remove. */
export function MyListPage() {
  const { profileId, country, ready } = useDiscoveryContext();
  const { query, mutation } = useWatchlist(profileId, country);
  const items = query.data?.items ?? [];

  return (
    <div className="page-x page-top mx-auto w-full max-w-content pb-16">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">{t("pages.my_list.title")}</h1>
          <p className="mt-1.5 text-sm text-ink-muted sm:text-[15px]">{t("pages.my_list.subtitle")}</p>
        </div>
      </div>

      <div className="mt-6 sm:mt-8">
        {!ready || query.isPending ? (
          <GridSkeleton count={6} />
        ) : query.isError ? (
          <ErrorState message={query.error?.message} onRetry={query.refetch} />
        ) : items.length ? (
          <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6">
            {items.map((item) => (
              <PosterCard
                key={item.title_id || item.id}
                title={item.name || item.title || item.original_title}
                slug={item.slug}
                year={item.year || item.release_year}
                maturity={item.maturity_code || item.maturity_rating_id}
                imageUrl={item.poster_url || item.poster_artwork_url || item.imageUrl}
                locked={item.is_locked}
                releaseDate={item.is_upcoming ? item.release_date : ""}
                inMyList
                onToggleList={() => mutation.mutate(item.title_id || item.id)}
                className="w-full"
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={List}
            title={t("discovery.my_list_empty_title")}
            message={t("discovery.my_list_empty")}
            action={
              <Link
                to="/"
                className="inline-flex h-10 items-center rounded-full bg-brand px-5 text-sm font-bold text-brand-on shadow-[0_10px_30px_-10px_rgba(245,180,0,0.7)] transition-colors hover:bg-brand-hover"
              >
                {t("nav.home")}
              </Link>
            }
          />
        )}
      </div>
    </div>
  );
}

export default MyListPage;
