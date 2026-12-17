import { useEffect, useState } from "react";
import { Drawer } from "@/components/ui/DsDrawer";
import { Button } from "@/components/ui/DsButton";
import { Input, Select, Switch } from "@/components/ui/DsFields";
import { CuratedTitlePicker } from "@/components/admin/homepage/CuratedTitlePicker";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { HOMEPAGE_ROWS_KEY } from "@/hooks/useHomepageAdmin";
import { homepageAdminService } from "@/services/homepageAdminService";
import { HOMEPAGE_ROW_TYPE } from "@/domain/enums";
import { toLocalInputValue } from "@/domain/dates";
import { t } from "@/i18n";

const CURATED = "curated";

/** Create or edit one home row; the fields follow the row type. */
export function RowEditorDrawer({ open, onOpenChange, row, genres = [] }) {
  const [form, setForm] = useState({});
  const [titles, setTitles] = useState([]);

  const save = useServiceMutation(
    async ({ items, ...input }) => {
      const saved = await homepageAdminService.upsertRow(input);
      if (input.row_type === CURATED) {
        await homepageAdminService.setRowItems({
          row_id: saved.id,
          title_ids: items.map((item) => item.title_id),
        });
      }
      return saved;
    },
    {
      successMessageKey: "homepage.row_saved",
      invalidateKeys: [HOMEPAGE_ROWS_KEY],
    },
  );

  useEffect(() => {
    if (!open) return;
    setForm({
      id: row?.id,
      name: row?.name ?? "",
      row_type: row?.row_type ?? "curated",
      source_ref_id: row?.source_ref_id ?? "",
      max_items: row?.max_items ?? 20,
      active_from: toLocalInputValue(row?.active_from),
      active_to: toLocalInputValue(row?.active_to),
      is_active: row?.is_active !== false,
    });
    setTitles(row?.curated_titles ?? []);
  }, [open, row]);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async () => {
    await save.mutateAsync({
      ...form,
      max_items: Number(form.max_items) || 20,
      active_from: form.active_from ? new Date(form.active_from).toISOString() : null,
      active_to: form.active_to ? new Date(form.active_to).toISOString() : null,
      items: form.row_type === CURATED ? titles : [],
    });
    onOpenChange(false);
  };

  const typeOptions = HOMEPAGE_ROW_TYPE.map((value) => ({
    value,
    label: t(`homepage.type_${value}`),
  }));

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={t(row ? "homepage.edit_row" : "homepage.new_row")}
      footer={
        <div className="flex w-full justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button loading={save.isPending} disabled={!form.name} onClick={submit}>
            {t("common.save")}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("homepage.row_name")}</span>
          <Input value={form.name ?? ""} onChange={(event) => set("name", event.target.value)} />
        </label>

        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("homepage.row_type")}</span>
          <Select
            value={form.row_type}
            onValueChange={(value) => set("row_type", value)}
            options={typeOptions}
          />
        </label>

        {form.row_type === "genre" ? (
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">
              {t("homepage.choose_genre")}
            </span>
            <Select
              value={form.source_ref_id ?? ""}
              onValueChange={(value) => set("source_ref_id", value)}
              options={[
                { value: "", label: "-" },
                ...genres.map((item) => ({
                  value: item.id,
                  label: item.name,
                })),
              ]}
            />
          </label>
        ) : null}

        {form.row_type === CURATED ? (
          <div className="space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("homepage.curated_titles")}</span>
            <CuratedTitlePicker value={titles} onChange={setTitles} />
          </div>
        ) : null}

        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("homepage.max_items")}</span>
          <Input
            type="number"
            min={1}
            max={30}
            value={form.max_items ?? 20}
            onChange={(event) => set("max_items", event.target.value)}
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("homepage.active_from")}</span>
            <Input
              type="datetime-local"
              value={form.active_from ?? ""}
              onChange={(event) => set("active_from", event.target.value)}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("homepage.active_to")}</span>
            <Input
              type="datetime-local"
              value={form.active_to ?? ""}
              onChange={(event) => set("active_to", event.target.value)}
            />
          </label>
        </div>

        <Switch
          checked={form.is_active !== false}
          onCheckedChange={(checked) => set("is_active", checked)}
          label={t("homepage.active")}
        />
      </div>
    </Drawer>
  );
}

export default RowEditorDrawer;