import { useQuery } from "@tanstack/react-query";
import { TitleGrid } from "@/components/subscriber/TitleGrid";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useDiscoveryContext } from "@/hooks/useDiscoveryContext";
import { catalogService } from "@/services/catalogService";
import { t } from "@/i18n";

/** One published collection: its published, available titles. */
export function CollectionPage({ slug }) {
  const { profileId, country, ready } = useDiscoveryContext();
  const query = useQuery({
    queryKey: ["collection", slug, profileId || "guest", country],
    enabled: ready,
    queryFn: () => catalogService.getCollection({ profileId, country, slug }),
    retry: false,
  });

  const collection = query.data?.collection;
  const items = query.data?.items ?? [];

  return (
    <div>
      <header className="page-x page-top pb-6">
        <h1 className="font-display text-[28px] font-semibold text-ink sm:text-[34px]">
          {collection?.name ?? t("pages.collection.title")}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          {collection?.description || t("pages.collection.subtitle")}
        </p>
      </header>

      <div className="page-x pb-16">
        {query.isLoading ? (
          <Skeleton className="h-64 w-full rounded-card" />
        ) : query.isError ? (
          <EmptyState title={t("pages.collection.not_found")} />
        ) : !items.length ? (
          <EmptyState title={t("pages.collection.empty")} />
        ) : (
          <TitleGrid items={items} />
        )}
      </div>
    </div>
  );
}

export default CollectionPage;