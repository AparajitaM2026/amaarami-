import { useEffect, useMemo, useState } from "react";
import { Search as SearchIcon, SlidersHorizontal } from "lucide-react";
import { TitleGrid } from "@/components/subscriber/TitleGrid";
import { Button } from "@/components/ui/DsButton";
import { Drawer } from "@/components/ui/DsDrawer";
import { Input, Select } from "@/components/ui/DsFields";
import { GridSkeleton } from "@/components/subscriber/CatalogSkeletons";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useActiveProfile } from "@/components/profile/ActiveProfileContext";
import { useCatalogSearch } from "@/hooks/useCatalogSearch";
import { t } from "@/i18n";

const EMPTY_FILTERS = { type: "", genreId: "", language: "", yearFrom: "", yearTo: "" };
const RECENT_LIMIT = 8;

/** Search with debounce, filters and per-profile recent searches. */
export function SearchPage({ initialTerm = "" }) {
  const { activeProfile } = useActiveProfile();
  const [text, setText] = useState(initialTerm);
  const [term, setTerm] = useState(initialTerm.trim());
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [draft, setDraft] = useState(EMPTY_FILTERS);
  const [recent, setRecent] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const storageKey = `recent_searches_${activeProfile?.id ?? "guest"}`;

  useEffect(() => {
    const raw = window.localStorage.getItem(storageKey);
    try {
      setRecent(Array.isArray(JSON.parse(raw ?? "[]")) ? JSON.parse(raw ?? "[]") : []);
    } catch {
      setRecent([]);
    }
  }, [storageKey]);

  useEffect(() => {
    const timer = setTimeout(() => setTerm(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  const remember = (value) => {
    const next = [value, ...recent.filter((item) => item !== value)].slice(0, RECENT_LIMIT);
    setRecent(next);
    window.localStorage.setItem(storageKey, JSON.stringify(next));
  };

  const query = useCatalogSearch({ q: term, ...filters });
  const data = query.data;
  const short = term.length < 2;

  const genreOptions = useMemo(
    () => [
      { value: "", label: t("discovery.any") },
      ...(data?.genres ?? []).map((row) => ({ value: row.id, label: row.name })),
    ],
    [data?.genres],
  );

  const languageOptions = useMemo(
    () => [
      { value: "", label: t("discovery.any") },
      ...(data?.languages ?? []).map((row) => ({ value: row.code, label: row.name })),
    ],
    [data?.languages],
  );

  return (
    <div className="page-x page-top pb-16">
      <h1 className="page-title">{t("pages.search.title")}</h1>

      <div className="mt-5 flex flex-wrap items-center gap-2 sm:mt-6 sm:gap-3">
        <div className="relative min-w-0 flex-1">
          <SearchIcon
            className="pointer-events-none absolute start-4 top-1/2 z-[1] h-5 w-5 -translate-y-1/2 text-ink-subtle"
            aria-hidden="true"
          />
          <Input
            autoFocus
            value={text}
            onChange={(event) => setText(event.target.value)}
            onBlur={() => {
              if (term.length >= 2) remember(term);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && text.trim().length >= 2) remember(text.trim());
            }}
            placeholder={t("discovery.search_placeholder")}
            aria-label={t("common.search")}
            className="h-12 !rounded-full border-white/10 bg-[#15151c] ps-12 text-[15px] focus-visible:border-brand sm:h-14 sm:text-base"
          />
        </div>
        <Button
          variant="secondary"
          className="h-12 !rounded-full px-5 sm:h-14"
          onClick={() => {
            setDraft(filters);
            setDrawerOpen(true);
          }}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          {t("discovery.filters")}
        </Button>
      </div>

      {short ? (
        <div className="mt-8 space-y-4">
          <p className="text-sm text-ink-muted">{t("discovery.search_hint")}</p>
          {recent.length ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-medium uppercase tracking-[0.08em] text-ink-subtle">
                  {t("discovery.recent_searches")}
                </h2>
                <button
                  type="button"
                  className="text-[13px] text-ink-muted hover:text-brand"
                  onClick={() => {
                    setRecent([]);
                    window.localStorage.removeItem(storageKey);
                  }}
                >
                  {t("discovery.clear_recent")}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recent.map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setText(value)}
                    className="h-9 rounded-full border border-white/10 bg-white/[0.04] px-4 text-[13px] text-ink-muted transition-colors hover:border-brand/60 hover:text-ink"
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {!short && query.isPending ? <GridSkeleton className="mt-8" count={12} /> : null}

      {!short && query.isError ? (
        <div className="mt-8">
          <ErrorState message={query.error?.message} onRetry={query.refetch} />
        </div>
      ) : null}

      {!short && data && !data.items?.length ? (
        <div className="mt-8 space-y-4">
          <EmptyState title={t("discovery.no_matches", { q: term })} />
          {data.suggestions?.length ? (
            <div className="space-y-2">
              <p className="text-[13px] text-ink-subtle">{t("discovery.try_genre")}</p>
              <div className="flex flex-wrap gap-2">
                {data.suggestions.map((genre) => (
                  <button
                    key={genre.id}
                    type="button"
                    onClick={() => setFilters((current) => ({ ...current, genreId: genre.id }))}
                    className="h-9 rounded-full border border-white/10 bg-white/[0.04] px-4 text-[13px] text-ink-muted transition-colors hover:border-brand/60 hover:text-ink"
                  >
                    {genre.name}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {!short && data?.items?.length ? (
        <div className="mt-8 space-y-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-subtle">
            {t("discovery.results_count", { count: data.total })}
          </p>
          <TitleGrid items={data.items} />
        </div>
      ) : null}

      <Drawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title={t("discovery.filters")}
        description={t("discovery.filters_hint")}
        footer={
          <div className="flex w-full justify-between gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setDraft(EMPTY_FILTERS);
                setFilters(EMPTY_FILTERS);
              }}
            >
              {t("discovery.reset_filters")}
            </Button>
            <Button
              onClick={() => {
                setFilters(draft);
                setDrawerOpen(false);
                if (term.length >= 2) remember(term);
              }}
            >
              {t("discovery.apply_filters")}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("discovery.type")}</span>
            <Select
              value={draft.type}
              onValueChange={(value) => setDraft({ ...draft, type: value })}
              options={[
                { value: "", label: t("discovery.any") },
                { value: "movie", label: t("discovery.movies") },
                { value: "series", label: t("discovery.series") },
              ]}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("discovery.genre")}</span>
            <Select
              value={draft.genreId}
              onValueChange={(value) => setDraft({ ...draft, genreId: value })}
              options={genreOptions}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("discovery.language")}</span>
            <Select
              value={draft.language}
              onValueChange={(value) => setDraft({ ...draft, language: value })}
              options={languageOptions}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-[13px] text-ink-muted">{t("discovery.year_from")}</span>
              <Input
                type="number"
                inputMode="numeric"
                value={draft.yearFrom}
                onChange={(event) => setDraft({ ...draft, yearFrom: event.target.value })}
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-[13px] text-ink-muted">{t("discovery.year_to")}</span>
              <Input
                type="number"
                inputMode="numeric"
                value={draft.yearTo}
                onChange={(event) => setDraft({ ...draft, yearTo: event.target.value })}
              />
            </label>
          </div>
        </div>
      </Drawer>
    </div>
  );
}

export default SearchPage;