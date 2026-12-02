import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/DsModal";
import { Button } from "@/components/ui/DsButton";
import { Input, Select, Textarea } from "@/components/ui/DsFields";
import { CAMPAIGN_STATUS, CAMPAIGN_TYPE } from "@/domain/enums";
import { toLocalInputValue } from "@/domain/dates";
import { t } from "@/i18n";

const EMPTY = {
  name: "",
  campaign_type: "promotion",
  landing_slug: "",
  headline: "",
  description: "",
  starts_at: "",
  ends_at: "",
  markets: "",
  status: "draft",
};

function fromRow(row) {
  if (!row) return { ...EMPTY };
  return {
    ...EMPTY,
    ...row,
    starts_at: row.starts_at ? toLocalInputValue(row.starts_at) : "",
    ends_at: row.ends_at ? toLocalInputValue(row.ends_at) : "",
    markets: (row.markets ?? []).join(","),
  };
}

/** Create or edit one offer campaign. */
export function CampaignEditorModal({ open, onOpenChange, campaign, busy, onSave }) {
  const [form, setForm] = useState(() => fromRow(campaign));

  useEffect(() => {
    if (open) setForm(fromRow(campaign));
  }, [open, campaign]);

  const set = (patch) => setForm((current) => ({ ...current, ...patch }));

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={campaign ? t("campaigns.edit_title") : t("campaigns.new_title")}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange?.(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            loading={busy}
            disabled={!form.name || !form.landing_slug}
            onClick={() =>
              onSave({
                id: campaign?.id,
                name: form.name,
                campaign_type: form.campaign_type,
                landing_slug: form.landing_slug,
                headline: form.headline,
                description: form.description,
                starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : "",
                ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : "",
                markets: String(form.markets ?? "")
                  .split(",")
                  .map((value) => value.trim().toUpperCase())
                  .filter(Boolean),
                status: form.status,
              })
            }
          >
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="text-ink-muted">{t("campaigns.name")}</span>
          <Input className="mt-1" value={form.name} onChange={(event) => set({ name: event.target.value })} />
        </label>
        <label className="text-sm">
          <span className="text-ink-muted">{t("campaigns.type")}</span>
          <div className="mt-1">
            <Select
              value={form.campaign_type}
              onValueChange={(value) => set({ campaign_type: value })}
              options={CAMPAIGN_TYPE.map((value) => ({ value, label: t(`campaigns.type_name.${value}`) }))}
            />
          </div>
        </label>
        <label className="text-sm">
          <span className="text-ink-muted">{t("campaigns.slug")}</span>
          <Input
            className="mt-1"
            value={form.landing_slug}
            placeholder="winter"
            onChange={(event) => set({ landing_slug: event.target.value.toLowerCase() })}
          />
        </label>
        <label className="text-sm">
          <span className="text-ink-muted">{t("campaigns.status")}</span>
          <div className="mt-1">
            <Select
              value={form.status}
              onValueChange={(value) => set({ status: value })}
              options={CAMPAIGN_STATUS.map((value) => ({
                value,
                label: t(`campaigns.status_name.${value}`),
              }))}
            />
          </div>
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="text-ink-muted">{t("campaigns.headline")}</span>
          <Input
            className="mt-1"
            value={form.headline}
            maxLength={160}
            onChange={(event) => set({ headline: event.target.value })}
          />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="text-ink-muted">{t("campaigns.description")}</span>
          <Textarea
            className="mt-1"
            rows={3}
            value={form.description}
            maxLength={600}
            onChange={(event) => set({ description: event.target.value })}
          />
        </label>
        <label className="text-sm">
          <span className="text-ink-muted">{t("coupons.valid_from")}</span>
          <Input
            className="mt-1"
            type="datetime-local"
            value={form.starts_at}
            onChange={(event) => set({ starts_at: event.target.value })}
          />
        </label>
        <label className="text-sm">
          <span className="text-ink-muted">{t("coupons.valid_to")}</span>
          <Input
            className="mt-1"
            type="datetime-local"
            value={form.ends_at}
            onChange={(event) => set({ ends_at: event.target.value })}
          />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="text-ink-muted">{t("coupons.markets")}</span>
          <Input
            className="mt-1"
            placeholder="GLOBAL,IN"
            value={form.markets}
            onChange={(event) => set({ markets: event.target.value })}
          />
        </label>
      </div>
    </Modal>
  );
}

export default CampaignEditorModal;