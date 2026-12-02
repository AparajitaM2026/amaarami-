import { Checkbox, Input, Select } from "@/components/ui/DsFields";
import { CountryMultiSelect } from "@/components/admin/settings/CountryMultiSelect";
import { rightsEndState } from "@/components/admin/shorts/shortMeta";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const localOf = (iso) => (iso ? new Date(iso).toISOString().slice(0, 16) : "");
const isoOf = (value) => (value ? new Date(value).toISOString() : "");

function Field({ label, children, hint }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[12px] font-medium text-ink-muted">{label}</span>
      {children}
      {hint ? <span className="block text-[12px] text-ink-subtle">{hint}</span> : null}
    </label>
  );
}

/** An original's rights record: who, for how long, and where we may show it. */
export function ShortRightsSection({ form, set, options, disabled }) {
  const end = rightsEndState(form.rights_end);
  return (
    <section className="space-y-4 rounded-card border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[13px] font-semibold text-ink">{t("admin.shorts.rights_title")}</h3>
        {form.rights_end ? (
          <span
            className={cn(
              "text-[12px] font-medium",
              end.tone === "danger"
                ? "text-danger"
                : end.tone === "warning"
                  ? "text-warning"
                  : "text-ink-muted",
            )}
          >
            {t("admin.shorts.rights_end")}: {end.label}
          </span>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("admin.shorts.rights_owner")}>
          <Select
            ariaLabel={t("admin.shorts.rights_owner")}
            value={form.rights_owner_id ?? ""}
            onValueChange={(value) => set({ rights_owner_id: value })}
            options={(options?.licensors ?? []).map((row) => ({ value: row.id, label: row.name }))}
            disabled={disabled}
          />
        </Field>

        <Field label={t("admin.shorts.rights_reference")}>
          <Input
            value={form.rights_reference ?? ""}
            maxLength={160}
            disabled={disabled}
            onChange={(event) => set({ rights_reference: event.target.value })}
          />
        </Field>

        <Field label={t("admin.shorts.rights_start")}>
          <Input
            type="datetime-local"
            className="keep-ltr"
            value={localOf(form.rights_start)}
            disabled={disabled}
            onChange={(event) => set({ rights_start: isoOf(event.target.value) })}
          />
        </Field>

        <Field label={t("admin.shorts.rights_end")} hint={t("admin.shorts.rights_end_hint")}>
          <Input
            type="datetime-local"
            className="keep-ltr"
            value={localOf(form.rights_end)}
            disabled={disabled}
            onChange={(event) => set({ rights_end: isoOf(event.target.value) })}
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("admin.shorts.allowed_countries")} hint={t("admin.shorts.countries_hint")}>
          <CountryMultiSelect
            value={form.allowed_countries ?? []}
            disabled={disabled}
            onChange={(value) => set({ allowed_countries: value })}
          />
        </Field>
        <Field label={t("admin.shorts.blocked_countries")}>
          <CountryMultiSelect
            value={form.blocked_countries ?? []}
            disabled={disabled}
            onChange={(value) => set({ blocked_countries: value })}
          />
        </Field>
      </div>

      <Checkbox
        label={t("admin.shorts.rights_confirm")}
        checked={form.rights_confirmed === true}
        disabled={disabled}
        onCheckedChange={(checked) => set({ rights_confirmed: checked === true })}
      />
    </section>
  );
}

export default ShortRightsSection;