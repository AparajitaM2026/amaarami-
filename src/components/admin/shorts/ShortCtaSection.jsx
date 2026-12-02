import { useState } from "react";
import { Input, Select } from "@/components/ui/DsFields";
import { shortsAdminService } from "@/services/shortsAdminService";
import { t } from "@/i18n";

const DEFAULTS = {
  title: "Watch now",
  collection: "Explore",
  live_channel: "Watch live",
  plans: "See plans",
};

const TYPES = [
  { value: "none", labelKey: "admin.shorts.cta_none" },
  { value: "title", labelKey: "admin.shorts.cta_title" },
  { value: "collection", labelKey: "admin.shorts.cta_collection" },
  { value: "live_channel", labelKey: "admin.shorts.cta_live" },
  { value: "plans", labelKey: "admin.shorts.cta_plans" },
];

function Field({ label, children }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[12px] font-medium text-ink-muted">{label}</span>
      {children}
    </label>
  );
}

/** The one button an original shows. Targets are always inside the app. */
export function ShortCtaSection({ form, set, options, disabled }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const type = form.cta_type ?? "none";

  const searchTitles = async (value) => {
    setQuery(value);
    if (value.trim().length < 2) return setResults([]);
    const data = await shortsAdminService.titles(value);
    setResults(data?.titles ?? []);
  };

  const changeType = (value) =>
    set({
      cta_type: value,
      cta_target_id: "",
      cta_target_name: "",
      cta_label: value === "none" ? "" : form.cta_label || DEFAULTS[value] || "",
    });

  return (
    <section className="space-y-3 rounded-card border border-line bg-surface p-4">
      <h3 className="text-[13px] font-semibold text-ink">{t("admin.shorts.cta_title_section")}</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("admin.shorts.cta_type")}>
          <Select
            ariaLabel={t("admin.shorts.cta_type")}
            value={type}
            onValueChange={changeType}
            disabled={disabled}
            options={TYPES.map((row) => ({ value: row.value, label: t(row.labelKey) }))}
          />
        </Field>

        {type === "none" ? null : (
          <Field label={t("admin.shorts.cta_label")}>
            <Input
              value={form.cta_label ?? ""}
              maxLength={40}
              disabled={disabled}
              placeholder={DEFAULTS[type] ?? ""}
              onChange={(event) => set({ cta_label: event.target.value })}
            />
          </Field>
        )}

        {type === "title" ? (
          <div className="sm:col-span-2">
            <Field label={t("admin.shorts.cta_target_title")}>
              <Input
                value={query}
                disabled={disabled}
                placeholder={t("admin.shorts.cta_target_title")}
                onChange={(event) => searchTitles(event.target.value)}
              />
              {results.length ? (
                <div className="mt-1 max-h-40 overflow-y-auto rounded-field border border-line bg-surface-elevated">
                  {results.map((row) => (
                    <button
                      key={row.id}
                      type="button"
                      className="block w-full px-3 py-2 text-start text-[12px] text-ink hover:bg-white/10"
                      onClick={() => {
                        set({ cta_target_id: row.id, cta_target_name: row.original_title });
                        setResults([]);
                        setQuery(row.original_title);
                      }}
                    >
                      {row.original_title}
                      <span className="ms-2 text-ink-subtle">{row.status}</span>
                    </button>
                  ))}
                </div>
              ) : null}
              {form.cta_target_id && form.cta_target_name ? (
                <span className="block text-[12px] text-ink-subtle">{form.cta_target_name}</span>
              ) : null}
            </Field>
          </div>
        ) : null}

        {type === "collection" ? (
          <div className="sm:col-span-2">
            <Field label={t("admin.shorts.cta_target_collection")}>
              <Select
                ariaLabel={t("admin.shorts.cta_target_collection")}
                value={form.cta_target_id ?? ""}
                disabled={disabled}
                onValueChange={(value) =>
                  set({
                    cta_target_id: value,
                    cta_target_name:
                      (options?.collections ?? []).find((row) => row.id === value)?.name ?? "",
                  })
                }
                options={(options?.collections ?? []).map((row) => ({ value: row.id, label: row.name }))}
              />
            </Field>
          </div>
        ) : null}

        {type === "live_channel" ? (
          <div className="sm:col-span-2">
            <Field label={t("admin.shorts.cta_target_live")}>
              <Select
                ariaLabel={t("admin.shorts.cta_target_live")}
                value={form.cta_target_id ?? ""}
                disabled={disabled}
                onValueChange={(value) =>
                  set({
                    cta_target_id: value,
                    cta_target_name:
                      (options?.live_channels ?? []).find((row) => row.id === value)?.name ?? "",
                  })
                }
                options={(options?.live_channels ?? []).map((row) => ({ value: row.id, label: row.name }))}
              />
            </Field>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default ShortCtaSection;