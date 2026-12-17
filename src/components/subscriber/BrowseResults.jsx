import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { CARD_WIDTH, ContentRow } from "@/components/subscriber/ContentRow";
import { PosterCard } from "@/components/subscriber/PosterCard";
import { TitleGrid } from "@/components/subscriber/TitleGrid";
import { Button } from "@/components/ui/DsButton";
import { Select } from "@/components/ui/DsFields";
import { GridSkeleton, RowSkeleton } from "@/components/subscriber/CatalogSkeletons";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useCatalogBrowse } from "@/hooks/useCatalogBrowse";
import { t } from "@/i18n";

const SORTS = [
  { value: "popular", label: t("discovery.sort_popular") },
  { value: "newest", label: t("discovery.sort_newest") },
  { value: "a_z", label: t("discovery.sort_az") },
];

/** Movies or series: genre rows first, then the grid for the chosen genre. */
export function BrowseResults({ type }) {
  const navigate = useNavigate();
  const [genreId, setGenreId] = useState("");
  const [sort, setSort] = useState("popular");
  const [page, setPage] = useState(1);
  const [loaded, setLoaded] = useState([]);

  const query = useCatalogBrowse({ type, genreId, sort, page });
  const data = query.data;

  useEffect(() => {
    setPage(1);
    setLoaded([]);
  }, [genreId, sort, type]);

  useEffect(() => {
    if (!data) return;
    setLoaded((previous) => {
      const base = data.page === 1 ? [] : previous;
      const seen = new Set(base.map((item) => item.title_id));
      const incoming = Array.isArray(data.items) ? data.items : [];
      return [...base, ...incoming.filter((item) => !seen.has(item.title_id))];
    });
  }, [data]);

  const open = (slug) => navigate({ to: "/title/$slug", params: { slug } });

  const genreOptions = [
    { value: "", label: t("discovery.all_genres") },
    ...(data?.genres ?? []).map((row) => ({ value: row.id, label: row.name })),
  ];

  const card = (item) => (
    <PosterCard
      key={item.title_id}
      title={item.name}
      slug={item.slug}
      year={item.year}
      maturity={item.maturity_code}
      imageUrl={item.poster_url}
      backdropUrl={item.backdrop_url}
      trailerUrl={item.trailer_url}
      badge={
        item.badges?.rank ? `#${item.badges.rank}` : item.badges?.is_new ? t("common.new") : ""
      }
      locked={item.is_locked}
      releaseDate={item.is_upcoming ? item.release_date : ""}
      onPlay={() => open(item.slug)}
      className={CARD_WIDTH.poster}
    />
  );

  return (
    <div className="space-y-8 pb-16">
      <div className="page-x flex flex-wrap items-end gap-3">
        <label className="block w-full space-y-1.5 sm:w-56">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-subtle">{t("discovery.genre")}</span>
          <Select
            value={genreId}
            onValueChange={setGenreId}
            options={genreOptions}
            placeholder={t("discovery.all_genres")}
          />
        </label>
        <label className="block w-full space-y-1.5 sm:w-44">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-subtle">{t("discovery.sort")}</span>
          <Select value={sort} onValueChange={setSort} options={SORTS} />
        </label>
      </div>

      {query.isError ? (
        <div className="page-x">
          <ErrorState message={query.error?.message} onRetry={query.refetch} />
        </div>
      ) : null}

      {query.isPending ? (
        genreId ? (
          <div className="page-x">
            <GridSkeleton />
          </div>
        ) : (
          <div className="space-y-10">
            <RowSkeleton />
            <RowSkeleton />
          </div>
        )
      ) : null}

      {data && !genreId ? (
        data.rows?.length ? (
          <div className="space-y-10">
            {data.rows.map((row) => (
              <ContentRow key={row.id} title={row.name}>
                {row.items.map(card)}
              </ContentRow>
            ))}
          </div>
        ) : (
          <div className="page-x">
            <EmptyState title={t("discovery.browse_empty")} />
          </div>
        )
      ) : null}

      {data && genreId ? (
        loaded.length ? (
          <div className="page-x space-y-6">
            <TitleGrid items={loaded} />
            {loaded.length < data.total ? (
              <div className="flex justify-center">
                <Button
                  variant="secondary"
                  loading={query.isFetching}
                  onClick={() => setPage((current) => current + 1)}
                >
                  {t("discovery.load_more")}
                </Button>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="page-x">
            <EmptyState title={t("discovery.browse_empty")} />
          </div>
        )
      ) : null}
    </div>
  );
}

export default BrowseResults;