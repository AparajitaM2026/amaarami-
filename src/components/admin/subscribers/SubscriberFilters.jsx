import { Input, Select } from "@/components/ui/DsFields";
import { ACCOUNT_STATUS } from "@/domain/enums";
import { t } from "@/i18n";

/** Search, account state and joined-between filters. */
export function SubscriberFilters({ filters, onChange }) {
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
          value={filters.account_status ?? ""}
          onValueChange={(value) => set({ account_status: value })}
          options={[
            { value: "", label: t("subscribers.any_account_status") },
            ...ACCOUNT_STATUS.map((value) => ({ value, label: t(`subscribers.account.${value}`) })),
          ]}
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