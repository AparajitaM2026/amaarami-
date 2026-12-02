import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/DsModal";
import { Button } from "@/components/ui/DsButton";
import { Input, Select, Switch, Textarea } from "@/components/ui/DsFields";
import { CountryPicker } from "@/components/catalogue/CountryPicker";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { rightsService } from "@/services/rightsService";
import { toLocalInputValue } from "@/domain/dates";
import { t } from "@/i18n";

const PLAN_OPTIONS = [
  { value: "", label: t("catalogue.rights.window_plans_all") },
  { value: "1", label: "1" },
  { value: "2", label: "2" },
  { value: "3", label: "3" },
];

/** Create or edit one licence window. */
export function LicenceWindowModal({ open, onOpenChange, window: row, titleId, licensors }) {
  const [form, setForm] = useState({});
  const search = useServiceMutation(catalogueService.listTitles, {});

  const save = useServiceMutation(rightsService.upsertWindow, {
    successMessageKey: "catalogue.rights.window_saved",
    invalidateKeys: [["catalogue", "licence-windows"], ["catalogue", "unlicensed-published"]],
  });

  useEffect(() => {
    if (!open) return;
    setForm({
      title_id: row?.title_id ?? titleId ?? "",
      licensor_id: row?.licensor_id ?? "",
      start_at: toLocalInputValue(row?.start_at),
      end_at: toLocalInputValue(row?.end_at),
      territories: row?.territories ?? [],
      worldwide: !(row?.territories ?? []).length,
      is_exclusive: Boolean(row?.is_exclusive),
      tier: row?.allowed_plan_tiers?.[0] ? String(row.allowed_plan_tiers[0]) : "",
      notes: row?.notes ?? "",
      title_name: row?.title_name ?? "",
    });
  }, [open, row, titleId]);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async () => {
    const saved = await save.mutateAsync({
      id: row?.id,
      title_id: form.title_id,
      licensor_id: form.licensor_id || "",
      start_at: new Date(form.start_at).toISOString(),
      end_at: new Date(form.end_at).toISOString(),
      territories: form.territories,
      is_exclusive: form.is_exclusive,
      allowed_plan_tiers: form.tier ? [Number(form.tier)] : [],
      notes: form.notes,
    });
    if (saved?.warnings?.length) {
      // Nothing to block on: the window is saved either way.
      console.info("licence window warnings", saved.warnings);
    }
    onOpenChange(false);
  };

  // A worldwide window keeps territories empty; turning the switch off requires
  // at least one country, so a window can never be saved with no territory.
  const valid =
    form.title_id &&
    form.start_at &&
    form.end_at &&
    (form.worldwide || (form.territories ?? []).length > 0);

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t(row ? "catalogue.rights.window_edit" : "catalogue.rights.window_new")}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button loading={save.isPending} disabled={!valid} onClick={submit}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1.5 sm:col-span-2">
          <span className="text-[13px] text-ink-muted">{t("catalogue.rights.window_title")}</span>
          {row ? (
            <Input value={form.title_name || form.title_id} disabled />
          ) : (
            <Input
              value={form.title_name}
              placeholder={t("catalogue.collections.search_titles")}
              onChange={(event) => {
                set("title_name", event.target.value);
                set("title_id", "");
                if (event.target.value.trim().length >= 2) {
                  search.mutate({ search: event.target.value.trim(), page_size: 6 });
                }
              }}
            />
          )}
          {!row && form.title_name && !form.title_id ? (
            <ul className="max-h-40 overflow-y-auto rounded-field border border-line bg-surface">
              {(search.data?.items ?? []).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="block w-full px-3 py-2 text-start text-[13px] text-ink hover:bg-white/5"
                    onClick={() => {
                      set("title_id", item.id);
                      set("title_name", item.name || item.original_title);
                    }}
                  >
                    {item.name || item.original_title}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </label>

        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.rights.window_licensor")}</span>
          <Select
            value={form.licensor_id}
            onValueChange={(value) => set("licensor_id", value)}
            placeholder="-"
            options={[
              { value: "", label: "-" },
              ...(licensors ?? []).map((item) => ({ value: item.id, label: item.name })),
            ]}
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.rights.window_plans")}</span>
          <Select
            value={form.tier ?? ""}
            onValueChange={(value) => set("tier", value)}
            options={PLAN_OPTIONS}
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.rights.window_start")}</span>
          <Input
            type="datetime-local"
            value={form.start_at ?? ""}
            onChange={(event) => set("start_at", event.target.value)}
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.rights.window_end")}</span>
          <Input
            type="datetime-local"
            value={form.end_at ?? ""}
            onChange={(event) => set("end_at", event.target.value)}
          />
        </label>

        <div className="space-y-2 sm:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] text-ink-muted">{t("catalogue.rights.window_territories")}</span>
            <Switch
              checked={Boolean(form.worldwide)}
              onCheckedChange={(checked) => {
                set("worldwide", checked);
                if (checked) set("territories", []);
              }}
              label={t("catalogue.rights.window_worldwide")}
            />
          </div>
          {form.worldwide ? (
            <p className="rounded-field border border-line bg-surface px-3 py-2 text-[13px] text-ink-muted">
              {t("catalogue.rights.window_worldwide")}
            </p>
          ) : (
            <CountryPicker
              value={form.territories ?? []}
              onChange={(value) => set("territories", value)}
              multiple
            />
          )}
        </div>

        <label className="block space-y-1.5 sm:col-span-2">
          <span className="text-[13px] text-ink-muted">{t("catalogue.rights.window_notes")}</span>
          <Textarea
            rows={2}
            maxLength={1000}
            value={form.notes ?? ""}
            onChange={(event) => set("notes", event.target.value)}
          />
        </label>
      </div>
    </Modal>
  );
}

export default LicenceWindowModal;