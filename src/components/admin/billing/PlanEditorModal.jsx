import { useEffect, useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { Checkbox, Input, Select, Switch, Textarea } from "@/components/ui/DsFields";
import { MAX_QUALITY } from "@/domain/enums";
import { t } from "@/i18n";

const EMPTY = {
  code: "",
  name: "",
  description: "",
  tier_rank: 1,
  max_profiles: 5,
  max_streams: 1,
  max_devices: 3,
  max_quality: "hd",
  downloads_allowed: false,
  is_active: true,
  sort_order: 1,
  highlight_label: "",
};

/** Create or edit one plan. */
export function PlanEditorModal({ open, onOpenChange, plan, onSave, saving }) {
  const [form, setForm] = useState(EMPTY);

  useEffect(() => {
    // Downloads stay off: the web app has no offline playback yet.
    if (open) setForm(plan ? { ...EMPTY, ...plan, downloads_allowed: false } : EMPTY);
  }, [open, plan]);

  const set = (patch) => setForm((current) => ({ ...current, ...patch }));

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={plan ? t("monetisation.edit_plan") : t("monetisation.new_plan")}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button size="sm" loading={saving} onClick={() => onSave(form)}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm text-ink-muted">
          {t("monetisation.code")}
          <Input value={form.code} onChange={(event) => set({ code: event.target.value })} className="mt-1" />
        </label>
        <label className="text-sm text-ink-muted">
          {t("monetisation.name")}
          <Input value={form.name} onChange={(event) => set({ name: event.target.value })} className="mt-1" />
        </label>
        <label className="text-sm text-ink-muted sm:col-span-2">
          {t("monetisation.description")}
          <Textarea
            value={form.description}
            onChange={(event) => set({ description: event.target.value })}
            className="mt-1"
            rows={2}
          />
        </label>
        {[
          ["tier_rank", t("monetisation.tier")],
          ["max_profiles", t("monetisation.max_profiles")],
          ["max_streams", t("monetisation.max_streams")],
          ["max_devices", t("monetisation.max_devices")],
          ["sort_order", t("monetisation.sort_order")],
        ].map(([field, label]) => (
          <label key={field} className="text-sm text-ink-muted">
            {label}
            <Input
              type="number"
              min={1}
              value={form[field]}
              onChange={(event) => set({ [field]: Number(event.target.value) })}
              className="mt-1"
            />
          </label>
        ))}
        <label className="text-sm text-ink-muted">
          {t("monetisation.max_quality")}
          <Select
            value={form.max_quality}
            onValueChange={(value) => set({ max_quality: value })}
            className="mt-1"
            options={MAX_QUALITY.map((value) => ({ value, label: value.toUpperCase() }))}
          />
        </label>
        <label className="text-sm text-ink-muted">
          {t("monetisation.highlight_label")}
          <Input
            value={form.highlight_label}
            maxLength={20}
            placeholder={t("monetisation.highlight_label_placeholder")}
            onChange={(event) => set({ highlight_label: event.target.value })}
            className="mt-1"
          />
        </label>
        <div className="text-sm text-ink-muted">
          <Switch checked={form.downloads_allowed} label={t("monetisation.downloads")} disabled />
          <p className="mt-1 text-[12px] text-ink-subtle">{t("monetisation.downloads_note")}</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-ink-muted">
          <Checkbox
            checked={form.is_active}
            onCheckedChange={(checked) => set({ is_active: Boolean(checked) })}
          />
          {t("monetisation.active")}
        </label>
      </div>
    </Modal>
  );
}

export default PlanEditorModal;