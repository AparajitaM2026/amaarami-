import { Select, Switch } from "@/components/ui/DsFields";
import { REPORT_DAY_RANGES } from "@/domain/enums";
import { t } from "@/i18n";

/**
 * The filters every insight screen shares: market, date range and the
 * "Include simulated data" switch.
 */
export function InsightFilters({ filters, onChange, markets = [], showRange = true }) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="w-48">
        <Select
          value={filters.market_code ?? ""}
          onValueChange={(value) => onChange({ ...filters, market_code: value })}
          options={[
            { value: "", label: t("dashboard.all_markets") },
            ...markets.map((row) => ({ value: row.code, label: `${row.code} · ${row.name ?? ""}` })),
          ]}
        />
      </div>
      {showRange ? (
        <div className="w-40">
          <Select
            value={String(filters.days ?? 30)}
            onValueChange={(value) => onChange({ ...filters, days: Number(value) })}
            options={REPORT_DAY_RANGES.map((days) => ({
              value: String(days),
              label: t("dashboard.last_days", { count: days }),
            }))}
          />
        </div>
      ) : null}
      <div className="pb-1.5">
        <Switch
          label={t("dashboard.include_simulated")}
          checked={Boolean(filters.include_simulated)}
          onCheckedChange={(checked) => onChange({ ...filters, include_simulated: checked })}
        />
      </div>
    </div>
  );
}

export default InsightFilters;