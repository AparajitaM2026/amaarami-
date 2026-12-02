import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Input, Checkbox } from "@/components/ui/DsFields";
import { COUNTRIES, REGIONS, countryName } from "@/domain/countries";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/**
 * Country picker over the full ISO 3166-1 list: search, region shortcuts and a
 * scrollable checklist. `multiple={false}` behaves as a single select.
 */
export function CountryPicker({ value, onChange, multiple = true, className }) {
  const [search, setSearch] = useState("");

  const selected = useMemo(() => {
    if (multiple) return Array.isArray(value) ? value : [];
    return value ? [value] : [];
  }, [value, multiple]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return COUNTRIES;
    return COUNTRIES.filter(
      (country) =>
        country.name.toLowerCase().includes(term) || country.code.toLowerCase().includes(term),
    );
  }, [search]);

  const toggle = (code) => {
    if (!multiple) {
      onChange(selected[0] === code ? "" : code);
      return;
    }
    onChange(selected.includes(code) ? selected.filter((item) => item !== code) : [...selected, code]);
  };

  const addRegion = (region) => {
    const codes = COUNTRIES.filter((country) => country.region === region).map(
      (country) => country.code,
    );
    onChange([...new Set([...selected, ...codes])]);
  };

  return (
    <div className={cn("rounded-field border border-line bg-surface", className)}>
      <div className="flex items-center gap-2 border-b border-line px-3">
        <Search className="h-4 w-4 shrink-0 text-ink-subtle" aria-hidden="true" />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("catalogue.countries.search")}
          className="h-10 border-0 bg-transparent px-0 focus-visible:border-0"
        />
        {selected.length ? (
          <button
            type="button"
            onClick={() => onChange(multiple ? [] : "")}
            className="shrink-0 text-[12px] text-ink-muted hover:text-ink"
          >
            {t("catalogue.countries.clear")}
          </button>
        ) : null}
      </div>

      {multiple ? (
        <div className="flex flex-wrap gap-1.5 border-b border-line px-3 py-2">
          {REGIONS.map((region) => (
            <button
              key={region}
              type="button"
              onClick={() => addRegion(region)}
              className="rounded-full border border-line px-2 py-0.5 text-[12px] text-ink-muted transition-colors hover:border-white/25 hover:text-ink"
            >
              + {region}
            </button>
          ))}
        </div>
      ) : null}

      <div className="max-h-56 overflow-y-auto px-3 py-2">
        <div className="space-y-1">
          {visible.map((country) => (
            <Checkbox
              key={country.code}
              checked={selected.includes(country.code)}
              onCheckedChange={() => toggle(country.code)}
              label={`${country.name} · ${country.code}`}
            />
          ))}
          {visible.length === 0 ? (
            <p className="py-3 text-[13px] text-ink-subtle">{t("catalogue.countries.no_matches")}</p>
          ) : null}
        </div>
      </div>

      <p className="border-t border-line px-3 py-2 text-[12px] text-ink-subtle">
        {selected.length
          ? selected.map((code) => countryName(code) || code).join(", ")
          : t("catalogue.countries.none")}
      </p>
    </div>
  );
}

export default CountryPicker;