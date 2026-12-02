import { useState } from "react";
import { ComingSoonCard } from "@/components/subscriber/ComingSoonCard";
import { TitleGrid } from "@/components/subscriber/TitleGrid";
import { GridSkeleton } from "@/components/subscriber/CatalogSkeletons";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useCatalogNewAndPopular } from "@/hooks/useCatalogNewAndPopular";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const TABS = [
  { value: "new", labelKey: "discovery.tab_new" },
  { value: "coming_soon", labelKey: "discovery.tab_coming_soon" },
  { value: "top10", labelKey: "discovery.tab_top10" },
];

/** New arrivals, scheduled releases and the top ten. */
export function NewPopularPage() {
  const [tab, setTab] = useState("new");
  const query = useCatalogNewAndPopular(tab);
  const data = query.data;

  return (
    <div className="pb-16">
      <header className="page-x page-top pb-5 sm:pb-6">
        <h1 className="page-title">{t("pages.new.title")}</h1>
        <p className="mt-1.5 max-w-xl text-sm text-ink-muted sm:text-[15px]">{t("pages.new.subtitle")}</p>
      </header>

      <div className="page-x sticky top-[var(--header-h)] z-30 mb-6 sm:static">
        <div
          role="tablist"
          aria-label={t("pages.new.title")}
          className="no-scrollbar glass inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-white/[0.08] p-1 sm:bg-[#15151c]/80"
        >
          {TABS.map((item) => (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={tab === item.value}
              onClick={() => setTab(item.value)}
              className={cn("tab-pill", tab !== item.value && "hover:bg-white/[0.06]")}
            >
              {t(item.labelKey)}
            </button>
          ))}
        </div>
      </div>

      <div className="page-x">
        {query.isPending ? <GridSkeleton landscape count={8} /> : null}

        {query.isError ? (
          <ErrorState message={query.error?.message} onRetry={query.refetch} />
        ) : null}

        {data && !data.items?.length ? (
          <EmptyState
            title={
              tab === "coming_soon"
                ? t("discovery.coming_soon_empty")
                : t("discovery.new_empty")
            }
          />
        ) : null}

        {data?.items?.length ? (
          tab === "coming_soon" ? (
            <ul className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {data.items.map((item) => (
                <li key={item.title_id}>
                  <ComingSoonCard item={item} />
                </li>
              ))}
            </ul>
          ) : (
            <TitleGrid items={data.items} landscape />
          )
        ) : null}
      </div>
    </div>
  );
}

export default NewPopularPage;