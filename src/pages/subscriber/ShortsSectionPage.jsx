import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Film, Flame, Play, Search, X } from "lucide-react";
import { shortsService } from "@/services/shortsService";
import { Image } from "@/components/ui/image";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";

const GRID =
  "grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 md:grid-cols-5 md:gap-x-5 md:gap-y-8";

export function ShortsSectionPage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["shorts-section-feed", searchQuery],
    initialPageParam: "",
    queryFn: ({ pageParam }) =>
      shortsService.feed({
        cursor: pageParam || undefined,
        page_size: 25,
        q: searchQuery || undefined,
      }),
    getNextPageParam: (lastPage) => lastPage?.next_cursor || undefined,
  });

  const allItems = useMemo(
    () => (data?.pages ?? []).flatMap((page) => page?.items ?? []),
    [data]
  );

  const totalCount = data?.pages?.[0]?.total ?? allItems.length;

  return (
    <div className="page-x page-top min-h-screen bg-background pb-20">
      {/* Header — aligned to the navbar gutter via page-x */}
      <header className="flex flex-col gap-5 border-b border-white/[0.06] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="page-eyebrow inline-flex items-center gap-1.5">
            <Flame className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>AmaarAmi Originals</span>
            {totalCount > 0 ? (
              <span className="ms-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium normal-case tracking-normal text-white/80">
                {totalCount}
              </span>
            ) : null}
          </div>
          <h1 className="page-title mt-2">Shorts &amp; Reels</h1>
          <p className="mt-1.5 max-w-xl text-sm text-ink-muted sm:text-[15px]">
            Bengali music moments, mini stories &amp; exclusive vertical clips
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto sm:flex-nowrap">
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Search shorts..."
              aria-label="Search shorts"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 w-full rounded-full border border-white/10 bg-[#15151c]/80 pe-9 ps-10 text-sm text-white placeholder-white/40 transition-colors duration-150 hover:border-white/20 focus:border-brand focus:outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {searchQuery ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="absolute end-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-white/50 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {allItems.length > 0 ? (
            <button
              type="button"
              onClick={() =>
                navigate({
                  to: "/shorts/$shortId",
                  params: { shortId: allItems[0].id },
                })
              }
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-brand px-5 text-sm font-bold text-brand-on shadow-[0_10px_30px_-10px_rgba(245,180,0,0.7)] transition-all duration-150 hover:scale-[1.04] hover:bg-brand-hover active:scale-95"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Watch Reels</span>
            </button>
          ) : null}
        </div>
      </header>

      <section className="pt-7 sm:pt-8" aria-label="Shorts">
        {isLoading ? (
          <div className={GRID} aria-hidden="true">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="space-y-2.5">
                <Skeleton className="aspect-[4/5] w-full rounded-xl" />
                <Skeleton className="h-3.5 w-3/4 rounded-full" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <ErrorState
            title="Failed to load shorts"
            message={error?.message || "Please check your connection and try again."}
            onRetry={() => refetch()}
          />
        ) : allItems.length === 0 ? (
          <EmptyState
            icon={Film}
            title="No shorts found"
            message={searchQuery ? "Try searching with a different keyword." : undefined}
          />
        ) : (
          <>
            <div className={GRID}>
              {allItems.map((short, idx) => (
                <Link
                  key={`${short.id}-${idx}`}
                  to="/shorts/$shortId"
                  params={{ shortId: short.id }}
                  className="group flex min-w-0 flex-col rounded-xl focus-visible:outline-offset-4"
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-surface ring-1 ring-white/[0.08] transition-all duration-250 ease-out group-hover:-translate-y-1 group-hover:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.85)] group-hover:ring-brand/70 group-focus-visible:ring-brand">
                    <Image
                      src={short.poster_image || short.thumbnail_url}
                      alt={short.title}
                      fittingType="cover"
                      className="absolute inset-0 h-full w-full object-cover object-bottom transition-transform duration-500 ease-out group-hover:scale-105"
                    />

                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/60 to-transparent" />

                    <div className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                      <div className="flex h-12 w-12 scale-90 items-center justify-center rounded-full bg-brand text-brand-on shadow-[0_8px_24px_rgba(0,0,0,0.6)] transition-transform duration-250 ease-out group-hover:scale-100">
                        <Play className="ms-0.5 h-5 w-5 fill-current" aria-hidden="true" />
                      </div>
                    </div>
                  </div>

                  <p className="mt-2.5 truncate px-0.5 text-[13px] font-medium text-white/90 transition-colors duration-150 group-hover:text-brand sm:text-sm">
                    {short.title}
                  </p>
                </Link>
              ))}
            </div>

            {hasNextPage ? (
              <div className="mt-12 flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => fetchNextPage()}
                  disabled={isFetchingNextPage}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-white/15 bg-surface px-8 text-xs font-semibold text-white transition hover:border-brand hover:bg-brand/10 disabled:opacity-50"
                >
                  {isFetchingNextPage ? "Loading more..." : "Load More Shorts"}
                </button>
                <span className="text-[11px] text-white/40">
                  Showing {allItems.length} of {totalCount}
                </span>
              </div>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}

export default ShortsSectionPage;
