import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/DsModal";
import { Button } from "@/components/ui/DsButton";
import { Input, Select } from "@/components/ui/DsFields";
import { CountryPicker } from "@/components/catalogue/CountryPicker";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { rightsService } from "@/services/rightsService";
import { t } from "@/i18n";

const MODELS = [
  { value: "flat_fee", label: t("catalogue.rights.royalty_flat_fee") },
  { value: "revenue_share", label: t("catalogue.rights.royalty_revenue_share") },
  { value: "minimum_guarantee", label: t("catalogue.rights.royalty_minimum_guarantee") },
];

/** Create or edit a licensor and the royalty model of its contract. */
export function LicensorModal({ open, onOpenChange, licensor }) {
  const [form, setForm] = useState({});

  const save = useServiceMutation(rightsService.upsertLicensor, {
    successMessageKey: "catalogue.rights.licensor_saved",
    invalidateKeys: [["catalogue", "licensors"]],
  });

  useEffect(() => {
    if (!open) return;
    setForm({
      name: licensor?.name ?? "",
      contact_name: licensor?.contact_name ?? "",
      contact_email: licensor?.contact_email ?? "",
      country: licensor?.country ?? "",
      contract_ref: licensor?.contract_ref ?? "",
      royalty_model: licensor?.royalty_model ?? "flat_fee",
      royalty_rate_bps: licensor?.royalty_rate_bps ?? "",
      status: licensor?.status ?? "active",
    });
  }, [open, licensor]);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async () => {
    await save.mutateAsync({
      id: licensor?.id,
      ...form,
      royalty_rate_bps: form.royalty_rate_bps === "" ? undefined : Number(form.royalty_rate_bps),
    });
    onOpenChange(false);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t(licensor ? "catalogue.rights.licensor_edit" : "catalogue.rights.licensor_new")}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button loading={save.isPending} disabled={!form.name?.trim()} onClick={submit}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1.5 sm:col-span-2">
          <span className="text-[13px] text-ink-muted">{t("catalogue.rights.licensor_name")}</span>
          <Input value={form.name ?? ""} maxLength={160} onChange={set("name")} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.rights.licensor_contact_name")}</span>
          <Input value={form.contact_name ?? ""} maxLength={120} onChange={set("contact_name")} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.rights.licensor_contact_email")}</span>
          <Input
            type="email"
            value={form.contact_email ?? ""}
            maxLength={200}
            onChange={set("contact_email")}
          />
        </label>
        <div className="space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.rights.licensor_country")}</span>
          <CountryPicker
            value={form.country ?? ""}
            onChange={(value) => setForm((current) => ({ ...current, country: value }))}
            multiple={false}
          />
        </div>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.rights.licensor_contract")}</span>
          <Input value={form.contract_ref ?? ""} maxLength={120} onChange={set("contract_ref")} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.rights.licensor_royalty_model")}</span>
          <Select
            value={form.royalty_model}
            onValueChange={(value) => setForm((current) => ({ ...current, royalty_model: value }))}
            options={MODELS}
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.rights.licensor_royalty_rate")}</span>
          <Input
            inputMode="numeric"
            value={form.royalty_rate_bps ?? ""}
            onChange={set("royalty_rate_bps")}
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.rights.licensor_status")}</span>
          <Select
            value={form.status}
            onValueChange={(value) => setForm((current) => ({ ...current, status: value }))}
            options={[
              { value: "active", label: t("catalogue.rights.status_active") },
              { value: "inactive", label: t("catalogue.rights.status_inactive") },
            ]}
          />
        </label>
      </div>
    </Modal>
  );
}

export default LicensorModal;