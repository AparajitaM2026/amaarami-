import { useEffect, useState } from "react";
import { Drawer } from "@/components/ui/DsDrawer";
import { Button } from "@/components/ui/DsButton";
import { Input, Select, Switch } from "@/components/ui/DsFields";
import { MarketMultiSelect } from "@/components/admin/flags/MarketMultiSelect";
import { CuratedTitlePicker } from "@/components/admin/homepage/CuratedTitlePicker";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { HOMEPAGE_ROWS_KEY } from "@/hooks/useHomepageAdmin";
import { homepageAdminService } from "@/services/homepageAdminService";
import { LIVE_CATEGORY_LABELS } from "@/components/admin/live/liveMeta";
import { HOMEPAGE_ROW_TYPE } from "@/domain/enums";
import { toLocalInputValue } from "@/domain/dates";
import { t } from "@/i18n";

const SOURCE_TYPES = ["genre", "collection"];
const CURATED_TYPES = ["curated", "top10"];

/** Create or edit one home row; the fields follow the row type. */
export function RowEditorDrawer({ open, onOpenChange, row, genres = [], collections = [], markets = [] }) {
  const [form, setForm] = useState({});
  const [titles, setTitles] = useState([]);

  const save = useServiceMutation(
    async ({ items, ...input }) => {
      const saved = await homepageAdminService.upsertRow(input);
      if (CURATED_TYPES.includes(input.row_type)) {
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
      live_category: row?.live_category ?? "",
      target_markets: row?.target_markets ?? [],
      is_kids_row: Boolean(row?.is_kids_row),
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
      items: CURATED_TYPES.includes(form.row_type) ? titles : [],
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

        {SOURCE_TYPES.includes(form.row_type) ? (
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">
              {form.row_type === "genre" ? t("homepage.choose_genre") : t("homepage.choose_collection")}
            </span>
            <Select
              value={form.source_ref_id ?? ""}
              onValueChange={(value) => set("source_ref_id", value)}
              options={[
                { value: "", label: "-" },
                ...(form.row_type === "genre" ? genres : collections).map((item) => ({
                  value: item.id,
                  label: item.name,
                })),
              ]}
            />
          </label>
        ) : null}

        {form.row_type === "live_channels" ? (
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("homepage.live_category")}</span>
            <Select
              value={form.live_category ?? ""}
              onValueChange={(value) => set("live_category", value)}
              options={[
                { value: "", label: t("homepage.all_categories") },
                ...Object.entries(LIVE_CATEGORY_LABELS).map(([value, label]) => ({ value, label })),
              ]}
            />
          </label>
        ) : null}

        {CURATED_TYPES.includes(form.row_type) ? (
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
            max={50}
            value={form.max_items ?? 20}
            onChange={(event) => set("max_items", event.target.value)}
          />
        </label>

        <div className="space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("homepage.markets")}</span>
          <MarketMultiSelect
            value={form.target_markets ?? []}
            onChange={(value) => set("target_markets", value)}
            markets={markets}
          />
        </div>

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
          checked={Boolean(form.is_kids_row)}
          onCheckedChange={(checked) => set("is_kids_row", checked)}
          label={t("homepage.kids_row")}
        />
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