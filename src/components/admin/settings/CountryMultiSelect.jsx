import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/DsFields";
import { COUNTRIES, REGIONS, countriesInRegion } from "@/domain/countries";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/**
 * Country picker for a market: search, region shortcuts that add a whole
 * region, and the selected countries as removable chips.
 */
export function CountryMultiSelect({ value = [], onChange, disabled = false }) {
  const [term, setTerm] = useState("");

  const options = useMemo(() => {
    const needle = term.trim().toLowerCase();
    const taken = new Set(value);
    return COUNTRIES.filter(
      (country) =>
        !taken.has(country.code) &&
        (!needle ||
          country.name.toLowerCase().includes(needle) ||
          country.code.toLowerCase().includes(needle)),
    );
  }, [term, value]);

  const toggle = (code) => {
    if (disabled) return;
    onChange(value.includes(code) ? value.filter((item) => item !== code) : [...value, code]);
  };

  const addRegion = (region) => {
    if (disabled) return;
    const codes = countriesInRegion(region).map((country) => country.code);
    onChange([...new Set([...value, ...codes])].sort());
  };

  return (
    <div className={cn("space-y-2", disabled && "opacity-60")}>
      {value.length ? (
        <div className="flex flex-wrap gap-1.5">
          {value.map((code) => (
            <span
              key={code}
              className="inline-flex items-center gap-1 rounded-full border border-brand bg-brand/15 px-2 py-0.5 text-[12px] font-medium text-brand"
            >
              {code}
              {disabled ? null : (
                <button type="button" onClick={() => toggle(code)} aria-label={`${t("common.remove")} ${code}`}>
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </span>
          ))}
        </div>
      ) : null}

      <Input
        value={term}
        disabled={disabled}
        placeholder={t("admin.markets_page.search_countries")}
        onChange={(event) => setTerm(event.target.value)}
      />

      {disabled ? null : (
        <div className="flex flex-wrap gap-1.5">
          {REGIONS.map((region) => (
            <button
              key={region}
              type="button"
              onClick={() => addRegion(region)}
              className="rounded-full border border-line px-2 py-0.5 text-[11px] text-ink-muted transition-colors duration-150 hover:border-white/25 hover:text-ink"
            >
              + {t(`regions.${region}`)}
            </button>
          ))}
        </div>
      )}

      <ul className="max-h-44 overflow-y-auto rounded-field border border-line">
        {options.map((country) => (
          <li key={country.code}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => toggle(country.code)}
              className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-start text-[13px] text-ink hover:bg-white/10"
            >
              <span>{country.name}</span>
              <span className="text-ink-subtle">{country.code}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default CountryMultiSelect;