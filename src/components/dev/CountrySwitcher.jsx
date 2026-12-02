import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, Globe } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DevBadge } from "@/components/ui/DsBadge";
import { Input } from "@/components/ui/DsFields";
import { useCountry } from "@/hooks/useCountry";
import { useEnvironment } from "@/hooks/useEnvironment";
import { COUNTRIES, countryName } from "@/domain/countries";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/**
 * Development-only GeoProvider simulator: pick any country to see the pricing
 * market a visitor from there would be given. Hidden in production.
 */
export function CountrySwitcher({ className }) {
  const { country, setCountry } = useCountry();
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");

  const options = useMemo(() => {
    const needle = term.trim().toLowerCase();
    if (!needle) return COUNTRIES;
    return COUNTRIES.filter(
      (item) =>
        item.name.toLowerCase().includes(needle) || item.code.toLowerCase().includes(needle),
    );
  }, [term]);

  const choose = (code) => {
    setCountry(code);
    setOpen(false);
    setTerm("");
  };

  return (
    <div className={cn("flex items-center", className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={t("dev.country") || "Select Country"}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/20 bg-surface/50 px-3 text-[12px] font-medium text-ink transition-colors duration-150 hover:border-white/40 hover:bg-surface-elevated"
          >
            <Globe className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            <span>{country ? countryName(country) : "India"}</span>
            <ChevronsUpDown className="h-3 w-3 text-ink-subtle" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="w-64 rounded-field border-line bg-surface-elevated p-2 text-ink shadow-2xl"
        >
          <Input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder={t("common.search")}
            aria-label={t("common.search")}
            className="h-9"
          />
          <ul role="listbox" className="mt-2 max-h-64 overflow-y-auto">
            {options.map((item) => (
              <li key={item.code}>
                <button
                  type="button"
                  role="option"
                  aria-selected={country === item.code}
                  onClick={() => choose(item.code)}
                  className="flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-start text-[13px] text-ink hover:bg-white/10"
                >
                  <span className="truncate">
                    {item.name}
                    <span className="ms-1.5 text-ink-subtle">{item.code}</span>
                  </span>
                  {country === item.code ? (
                    <Check className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 border-t border-line px-2 pt-2 text-[11px] leading-relaxed text-ink-subtle">
            {t("dev.country_note")}
          </p>
        </PopoverContent>
      </Popover>
    </div>
  );
}

export default CountrySwitcher;