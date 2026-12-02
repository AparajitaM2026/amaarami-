import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/**
 * Multi-select for market codes. An empty list means every market.
 * `markets` are the codes that exist; when they have not loaded the current
 * value is still shown so nothing is lost.
 */
export function MarketMultiSelect({ value = [], onChange, markets = [], disabled = false }) {
  const codes = markets.length ? markets : value;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {codes.map((market) => {
        const active = value.includes(market);
        return (
          <button
            key={market}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            onClick={() =>
              onChange(active ? value.filter((item) => item !== market) : [...value, market])
            }
            className={cn(
              "rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors duration-150 disabled:opacity-50",
              active
                ? "border-brand bg-brand/15 text-brand"
                : "border-line text-ink-muted hover:border-white/25 hover:text-ink",
            )}
          >
            {market}
          </button>
        );
      })}
      {value.length === 0 ? (
        <span className="text-[12px] text-ink-subtle">{t("admin.flags_page.all_markets")}</span>
      ) : null}
    </div>
  );
}

export default MarketMultiSelect;