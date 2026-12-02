import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/DsModal";
import { Button } from "@/components/ui/DsButton";
import { Input, Select, Textarea, Checkbox } from "@/components/ui/DsFields";
import { COUPON_TYPE, PLAN_PERIOD } from "@/domain/enums";
import { toLocalInputValue } from "@/domain/dates";
import { t } from "@/i18n";

const EMPTY = {
  code: "",
  coupon_type: "percent",
  value: 20,
  currency: "",
  duration_cycles: 1,
  max_redemptions: "",
  per_account_limit: 1,
  valid_from: "",
  valid_to: "",
  plan_ids: "",
  periods: [],
  markets: "",
  is_first_time_only: false,
  campaign_id: "",
  is_active: true,
};

function fromRow(row) {
  if (!row) return { ...EMPTY };
  return {
    ...EMPTY,
    ...row,
    valid_from: row.valid_from ? toLocalInputValue(row.valid_from) : "",
    valid_to: row.valid_to ? toLocalInputValue(row.valid_to) : "",
    plan_ids: (row.plan_ids ?? []).join(","),
    markets: (row.markets ?? []).join(","),
    max_redemptions: row.max_redemptions ?? "",
  };
}

/** Create or edit one discount code. */
export function CouponEditorModal({ open, onOpenChange, coupon, campaigns = [], busy, onSave }) {
  const [form, setForm] = useState(() => fromRow(coupon));

  useEffect(() => {
    if (open) setForm(fromRow(coupon));
  }, [open, coupon]);

  const set = (patch) => setForm((current) => ({ ...current, ...patch }));

  const submit = () => {
    onSave({
      id: coupon?.id,
      code: form.code,
      coupon_type: form.coupon_type,
      value: Number(form.value),
      currency: form.currency,
      duration_cycles: Number(form.duration_cycles),
      max_redemptions: form.max_redemptions === "" ? null : Number(form.max_redemptions),
      per_account_limit: Number(form.per_account_limit),
      valid_from: form.valid_from ? new Date(form.valid_from).toISOString() : "",
      valid_to: form.valid_to ? new Date(form.valid_to).toISOString() : "",
      plan_ids: String(form.plan_ids ?? "").split(",").map((value) => value.trim()).filter(Boolean),
      periods: form.periods ?? [],
      markets: String(form.markets ?? "").split(",").map((value) => value.trim().toUpperCase()).filter(Boolean),
      is_first_time_only: Boolean(form.is_first_time_only),
      campaign_id: form.campaign_id ?? "",
      is_active: form.is_active !== false,
    });
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={coupon ? t("coupons.edit_title") : t("coupons.new_title")}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange?.(false)}>
            {t("common.cancel")}
          </Button>
          <Button loading={busy} disabled={!form.code} onClick={submit}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="text-ink-muted">{t("coupons.code")}</span>
          <Input
            className="mt-1"
            value={form.code}
            maxLength={20}
            onChange={(event) => set({ code: event.target.value.toUpperCase() })}
          />
        </label>
        <label className="text-sm">
          <span className="text-ink-muted">{t("coupons.type")}</span>
          <div className="mt-1">
            <Select
              value={form.coupon_type}
              onValueChange={(value) => set({ coupon_type: value })}
              options={COUPON_TYPE.map((value) => ({ value, label: t(`coupons.type_name.${value}`) }))}
            />
          </div>
        </label>
        <label className="text-sm">
          <span className="text-ink-muted">{t(`coupons.value_label.${form.coupon_type}`)}</span>
          <Input
            className="mt-1"
            type="number"
            value={form.value}
            onChange={(event) => set({ value: event.target.value })}
          />
        </label>
        {form.coupon_type === "fixed" ? (
          <label className="text-sm">
            <span className="text-ink-muted">{t("coupons.currency")}</span>
            <Input
              className="mt-1"
              value={form.currency}
              maxLength={3}
              onChange={(event) => set({ currency: event.target.value.toUpperCase() })}
            />
          </label>
        ) : null}
        <label className="text-sm">
          <span className="text-ink-muted">{t("coupons.duration")}</span>
          <Input
            className="mt-1"
            type="number"
            min={0}
            value={form.duration_cycles}
            onChange={(event) => set({ duration_cycles: event.target.value })}
          />
        </label>
        <label className="text-sm">
          <span className="text-ink-muted">{t("coupons.per_account")}</span>
          <Input
            className="mt-1"
            type="number"
            min={1}
            value={form.per_account_limit}
            onChange={(event) => set({ per_account_limit: event.target.value })}
          />
        </label>
        <label className="text-sm">
          <span className="text-ink-muted">{t("coupons.max_redemptions")}</span>
          <Input
            className="mt-1"
            type="number"
            min={0}
            placeholder={t("coupons.unlimited")}
            value={form.max_redemptions}
            onChange={(event) => set({ max_redemptions: event.target.value })}
          />
        </label>
        <label className="text-sm">
          <span className="text-ink-muted">{t("coupons.campaign")}</span>
          <div className="mt-1">
            <Select
              value={form.campaign_id ?? ""}
              onValueChange={(value) => set({ campaign_id: value })}
              options={[
                { value: "", label: t("coupons.no_campaign") },
                ...campaigns.map((row) => ({ value: row.id, label: row.name })),
              ]}
            />
          </div>
        </label>
        <label className="text-sm">
          <span className="text-ink-muted">{t("coupons.valid_from")}</span>
          <Input
            className="mt-1"
            type="datetime-local"
            value={form.valid_from}
            onChange={(event) => set({ valid_from: event.target.value })}
          />
        </label>
        <label className="text-sm">
          <span className="text-ink-muted">{t("coupons.valid_to")}</span>
          <Input
            className="mt-1"
            type="datetime-local"
            value={form.valid_to}
            onChange={(event) => set({ valid_to: event.target.value })}
          />
        </label>
        <label className="text-sm">
          <span className="text-ink-muted">{t("coupons.plan_codes")}</span>
          <Input
            className="mt-1"
            placeholder="basic,standard"
            value={form.plan_ids}
            onChange={(event) => set({ plan_ids: event.target.value })}
          />
        </label>
        <label className="text-sm">
          <span className="text-ink-muted">{t("coupons.markets")}</span>
          <Input
            className="mt-1"
            placeholder="GLOBAL,IN"
            value={form.markets}
            onChange={(event) => set({ markets: event.target.value })}
          />
        </label>
        <div className="text-sm sm:col-span-2">
          <span className="text-ink-muted">{t("coupons.periods")}</span>
          <div className="mt-1.5 flex flex-wrap gap-3">
            {PLAN_PERIOD.map((period) => (
              <Checkbox
                key={period}
                label={t(`billing.period.${period}`)}
                checked={(form.periods ?? []).includes(period)}
                onCheckedChange={(checked) =>
                  set({
                    periods: checked
                      ? [...(form.periods ?? []), period]
                      : (form.periods ?? []).filter((entry) => entry !== period),
                  })
                }
              />
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <Checkbox
            label={t("coupons.first_time_only")}
            checked={Boolean(form.is_first_time_only)}
            onCheckedChange={(checked) => set({ is_first_time_only: Boolean(checked) })}
          />
        </label>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <Checkbox
            label={t("coupons.active")}
            checked={form.is_active !== false}
            onCheckedChange={(checked) => set({ is_active: Boolean(checked) })}
          />
        </label>
      </div>
    </Modal>
  );
}

export default CouponEditorModal;