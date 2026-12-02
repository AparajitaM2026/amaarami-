import { BrowseResults } from "@/components/subscriber/BrowseResults";
import { t } from "@/i18n";

export function MoviesPage() {
  return (
    <div>
      <header className="page-x page-top pb-6 sm:pb-8">
        <h1 className="page-title">{t("pages.movies.title")}</h1>
        <p className="mt-1.5 max-w-xl text-sm text-ink-muted sm:text-[15px]">{t("pages.movies.subtitle")}</p>
      </header>
      <BrowseResults type="movie" />
    </div>
  );
}

export default MoviesPage;
