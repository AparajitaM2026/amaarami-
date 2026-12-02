import { COUNTRIES, countryName } from "@/domain/countries";
import { t } from "@/i18n";

/**
 * "Worldwide", "2 countries" or "Except 1 country" from a title's territory
 * fields. The count comes from src/domain/countries.js, so it always matches
 * the picker.
 */
export function availabilityLabel(mode, territories) {
  const list = Array.isArray(territories) ? territories.filter((code) => countryName(code) !== "") : [];
  const total = COUNTRIES.length;
  if (mode === "block") {
    const covered = Math.max(total - new Set(list).size, 0);
    return t("catalogue.availability.countries_covered", { count: covered });
  }
  if (!list.length) return t("catalogue.availability.worldwide");
  return t("catalogue.availability.countries_covered", { count: new Set(list).size });
}

export function AvailabilityLabel({ mode, territories }) {
  return <span className="text-[13px] text-ink-muted">{availabilityLabel(mode, territories)}</span>;
}

export default AvailabilityLabel;