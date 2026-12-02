import { Input, Select } from "@/components/ui/DsFields";
import { SUBSCRIPTION_STATUS, ACCOUNT_STATUS } from "@/domain/enums";
import { t } from "@/i18n";

/** Search, status, plan, market, country and created-range filters. */
export function SubscriberFilters({ filters, onChange, plans = [], markets = [] }) {
  const set = (patch) => onChange({ ...filters, ...patch, page: 1 });
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="w-60">
        <Input
          value={filters.search ?? ""}
          placeholder={t("subscribers.search")}
          onChange={(event) => set({ search: event.target.value })}
        />
      </div>
      <div className="w-40">
        <Select
          value={filters.status ?? ""}
          onValueChange={(value) => set({ status: value })}
          options={[
            { value: "", label: t("subscribers.any_status") },
            ...SUBSCRIPTION_STATUS.map((value) => ({ value, label: t(`billing.status.${value}`) })),
            { value: "none", label: t("billing.status.none") },
          ]}
        />
      </div>
      <div className="w-40">
        <Select
          value={filters.account_status ?? ""}
          onValueChange={(value) => set({ account_status: value })}
          options={[
            { value: "", label: t("subscribers.any_account_status") },
            ...ACCOUNT_STATUS.map((value) => ({ value, label: t(`subscribers.account.${value}`) })),
          ]}
        />
      </div>
      <div className="w-40">
        <Select
          value={filters.plan_id ?? ""}
          onValueChange={(value) => set({ plan_id: value })}
          options={[
            { value: "", label: t("subscribers.any_plan") },
            ...plans.map((row) => ({ value: row.id, label: row.name })),
          ]}
        />
      </div>
      <div className="w-36">
        <Select
          value={filters.market_code ?? ""}
          onValueChange={(value) => set({ market_code: value })}
          options={[
            { value: "", label: t("dashboard.all_markets") },
            ...markets.map((row) => ({ value: row.code, label: row.code })),
          ]}
        />
      </div>
      <div className="w-32">
        <Input
          value={filters.country ?? ""}
          placeholder={t("subscribers.country")}
          maxLength={2}
          onChange={(event) => set({ country: event.target.value.toUpperCase() })}
        />
      </div>
      <div className="w-40">
        <Input
          type="date"
          aria-label={t("subscribers.created_from")}
          value={filters.created_from ?? ""}
          onChange={(event) => set({ created_from: event.target.value })}
        />
      </div>
      <div className="w-40">
        <Input
          type="date"
          aria-label={t("subscribers.created_to")}
          value={filters.created_to ?? ""}
          onChange={(event) => set({ created_to: event.target.value })}
        />
      </div>
    </div>
  );
}

export default SubscriberFilters;