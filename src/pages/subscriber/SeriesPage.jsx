import { BrowseResults } from "@/components/subscriber/BrowseResults";
import { t } from "@/i18n";

export function SeriesPage() {
  return (
    <div>
      <header className="page-x page-top pb-6">
        <h1 className="font-display text-[28px] font-semibold text-ink sm:text-[34px]">
          {t("pages.series.title")}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">{t("pages.series.subtitle")}</p>
      </header>
      <BrowseResults type="series" />
    </div>
  );
}

export default SeriesPage;