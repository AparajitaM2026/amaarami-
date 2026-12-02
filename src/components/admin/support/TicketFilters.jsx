import { FilterField } from "@/components/admin/FilterField";
import { Checkbox, Input, Select } from "@/components/ui/DsFields";
import { t } from "@/i18n";
import {
  applyStatusKey,
  categoryOptions,
  priorityOptions,
  statusFilterOptions,
  statusKeyOf,
} from "./ticketMeta";

/** The inbox filters, shared by the desktop bar and the mobile drawer. */
export function TicketFilters({ value, onChange, assignees = [] }) {
  const set = (patch) => onChange({ ...patch, page: 1 });
  const assigneeOptions = [
    { value: "", label: t("adminSupport.filter.any") },
    { value: "me", label: t("adminSupport.filter.me") },
    { value: "unassigned", label: t("adminSupport.filter.unassigned") },
    ...assignees.map((row) => ({ value: row.id, label: row.name })),
  ];
  const anyOption = { value: "", label: t("adminSupport.filter.any") };

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <FilterField label={t("adminSupport.filter.status")}>
        <Select
          value={statusKeyOf(value.status)}
          onValueChange={(next) => set({ status: applyStatusKey(next) })}
          options={statusFilterOptions()}
        />
      </FilterField>
      <FilterField label={t("adminSupport.filter.category")}>
        <Select
          value={value.category}
          onValueChange={(next) => set({ category: next })}
          options={[anyOption, ...categoryOptions()]}
        />
      </FilterField>
      <FilterField label={t("adminSupport.filter.priority")}>
        <Select
          value={value.priority}
          onValueChange={(next) => set({ priority: next })}
          options={[anyOption, ...priorityOptions()]}
        />
      </FilterField>
      <FilterField label={t("adminSupport.filter.assignee")}>
        <Select
          value={value.assignee}
          onValueChange={(next) => set({ assignee: next })}
          options={assigneeOptions}
        />
      </FilterField>
      <FilterField label={t("adminSupport.filter.search")} className="space-y-1 sm:col-span-2">
        <Input
          value={value.search}
          onChange={(event) => set({ search: event.target.value })}
          placeholder={t("adminSupport.filter.search_hint")}
        />
      </FilterField>
      <Checkbox
        className="sm:col-span-2"
        label={t("adminSupport.filter.overdue_only")}
        checked={Boolean(value.overdue_only)}
        onCheckedChange={(checked) => set({ overdue_only: Boolean(checked) })}
      />
    </div>
  );
}

export default TicketFilters;