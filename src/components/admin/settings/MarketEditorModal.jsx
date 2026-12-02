import { useEffect, useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { Input, Select, Switch } from "@/components/ui/DsFields";
import { CountryMultiSelect } from "@/components/admin/settings/CountryMultiSelect";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { ADMIN_MARKETS_KEY } from "@/hooks/useAdminMarkets";
import { usePublicSettings } from "@/hooks/usePublicSettings";
import { marketService } from "@/services/marketService";
import { t } from "@/i18n";

const LABEL = "text-[12px] font-medium uppercase tracking-[0.06em] text-ink-muted";
const EMPTY = { code: "", name: "", currency: "", billing_entity_id: "", countries: [], is_active: true };

/** Create or edit one pricing market. */
export function MarketEditorModal({ market, billingEntities = [], open, onOpenChange }) {
  const isNew = !market?.id;
  const isDefault = market?.is_default === true;
  const settings = usePublicSettings();
  const currencies = (settings.data?.["app.supported_currencies"] ?? []).map((code) => ({
    value: code,
    label: code,
  }));
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");

  const save = useServiceMutation(marketService.upsert, {
    successMessageKey: "admin.markets_page.saved",
    invalidateKeys: [ADMIN_MARKETS_KEY, ["admin", "feature-flags"], ["feature-flags"]],
  });

  useEffect(() => {
    if (!open) return;
    setError("");
    setForm(
      market?.id
        ? {
            code: market.code ?? "",
            name: market.name ?? "",
            currency: market.currency ?? "",
            billing_entity_id: market.billing_entity_id ?? "",
            countries: market.countries ?? [],
            is_active: market.is_active !== false,
          }
        : { ...EMPTY, currency: currencies[0]?.value ?? "" },
    );
  }, [open, market]);

  const update = (patch) => setForm((current) => ({ ...current, ...patch }));

  async function handleSave() {
    setError("");
    try {
      await save.mutateAsync({ id: market?.id, ...form, is_default: isDefault });
      onOpenChange(false);
    } catch (saveError) {
      setError(saveError?.message || t("errors.generic"));
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={isNew ? t("admin.markets_page.title_new") : t("admin.markets_page.title_edit")}
      size="lg"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button size="sm" loading={save.isPending} onClick={handleSave}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4 py-2">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <span className={LABEL}>{t("admin.markets_page.code")}</span>
            <Input
              value={form.code}
              disabled={!isNew}
              placeholder="NG"
              onChange={(event) => update({ code: event.target.value.toUpperCase() })}
            />
          </div>
          <div className="space-y-1.5">
            <span className={LABEL}>{t("admin.markets_page.name")}</span>
            <Input value={form.name} onChange={(event) => update({ name: event.target.value })} />
          </div>
          <div className="space-y-1.5">
            <span className={LABEL}>{t("admin.markets_page.currency")}</span>
            <Select value={form.currency} onValueChange={(value) => update({ currency: value })} options={currencies} />
          </div>
        </div>

        <div className="space-y-1.5">
          <span className={LABEL}>{t("admin.markets_page.billing")}</span>
          <Select
            value={form.billing_entity_id}
            onValueChange={(value) => update({ billing_entity_id: value })}
            options={billingEntities.map((entity) => ({ value: entity.id, label: entity.legal_name }))}
          />
        </div>

        <div className="space-y-1.5">
          <span className={LABEL}>{t("admin.markets_page.countries")}</span>
          {isDefault ? (
            <p className="text-[12px] text-ink-subtle">{t("admin.markets_page.default_note")}</p>
          ) : (
            <CountryMultiSelect
              value={form.countries}
              onChange={(countries) => update({ countries })}
            />
          )}
        </div>

        <Switch
          checked={form.is_active}
          disabled={isDefault}
          onCheckedChange={(checked) => update({ is_active: checked })}
          label={t("admin.markets_page.active")}
        />

        {error ? (
          <p role="alert" className="text-[13px] text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

export default MarketEditorModal;