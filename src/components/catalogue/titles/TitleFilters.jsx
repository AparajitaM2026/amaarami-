import { Input, Select } from "@/components/ui/DsFields";
import { CONTENT_STATUS } from "@/domain/enums";
import { useGenres, useLanguages } from "@/hooks/useCatalogueReference";
import { t } from "@/i18n";

/**
 * The title table's filter bar. Every change updates the filter object the page
 * hands to the backend; an empty value means "no filter".
 */
export function TitleFilters({ filters, onChange }) {
  const genres = useGenres();
  const languages = useLanguages();

  const set = (key) => (value) => onChange({ ...filters, [key]: value });

  const genreOptions = [
    { value: "", label: t("catalogue.filters.all_genres") },
    ...(genres.data?.items ?? []).map((genre) => ({ value: genre.id, label: genre.name })),
  ];
  const languageOptions = [
    { value: "", label: t("catalogue.filters.all_languages") },
    ...(languages.data?.items ?? []).map((language) => ({
      value: language.code,
      label: language.name,
    })),
  ];
  const statusOptions = [
    { value: "", label: t("catalogue.filters.all_statuses") },
    ...CONTENT_STATUS.map((status) => ({ value: status, label: t(`catalogue.status.${status}`) })),
  ];

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        <Input
          value={filters.search}
          onChange={(event) => set("search")(event.target.value)}
          placeholder={t("catalogue.filters.search")}
        />
        <Select
          value={filters.status}
          onValueChange={set("status")}
          options={statusOptions}
          placeholder={t("catalogue.filters.all_statuses")}
        />
        <Select
          value={filters.genre_id}
          onValueChange={set("genre_id")}
          options={genreOptions}
          placeholder={t("catalogue.filters.all_genres")}
        />
        <Select
          value={filters.language}
          onValueChange={set("language")}
          options={languageOptions}
          placeholder={t("catalogue.filters.all_languages")}
        />
        <Input
          value={filters.year}
          onChange={(event) => set("year")(event.target.value)}
          inputMode="numeric"
          placeholder={t("catalogue.filters.year")}
        />
      </div>

    </div>
  );
}

export default TitleFilters;