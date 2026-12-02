import { useState } from "react";
import { AlertTriangle, Plus } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { Input, Select } from "@/components/ui/DsFields";
import { ErrorState } from "@/components/ui/States";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { t } from "@/i18n";

const EMPTY = { billing_entity_id: "", country: "", tax_name: "", rate_percent: "0" };

/** Tax rules per billing company, with the worldwide-tax warning. */
export function TaxRulesTab({ query, canEdit, onSave, saving }) {
  const [form, setForm] = useState(EMPTY);
  const [open, setOpen] = useState(false);

  if (query.isPending) return <Skeleton className="h-48 w-full rounded-card" />;
  if (query.isError) return <ErrorState message={query.error?.message} onRetry={query.refetch} />;

  const { rules = [], billing_entities: billings = [], worldwide_warning: warning } = query.data ?? {};

  const submit = async () => {
    await onSave({
      billing_entity_id: form.billing_entity_id,
      country: form.country.trim().toUpperCase(),
      tax_name: form.tax_name,
      rate_bps: Math.round(Number(form.rate_percent || 0) * 100),
    });
    setOpen(false);
    setForm(EMPTY);
  };

  return (
    <div>
      {warning ? (
        <div className="mb-4 flex items-start gap-3 rounded-card border border-warning/40 bg-warning/10 p-4 text-sm text-warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-medium">{t("monetisation.tax_warning")}</p>
            <p className="text-ink-muted">{t("monetisation.tax_warning_body")}</p>
          </div>
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-[18px] font-semibold text-ink">{t("monetisation.tab_taxes")}</h2>
        <Button size="sm" disabled={!canEdit} onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("common.save")}
        </Button>
      </div>

      <div className="mt-3 overflow-x-auto rounded-card border border-line">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line bg-surface-elevated text-[12px] uppercase tracking-[0.06em] text-ink-subtle">
              <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.billing_company")}</th>
              <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.country")}</th>
              <th scope="col" className="px-4 py-2.5 text-start font-medium">{t("monetisation.tax_name")}</th>
              <th scope="col" className="px-4 py-2.5 text-end font-medium">{t("monetisation.rate_percent")}</th>
            </tr>
          </thead>
          <tbody>
            {rules.map((rule) => (
              <tr key={rule.id} className="border-b border-line/60 last:border-0">
                <td className="px-4 py-3 text-ink">{rule.billing_legal_name}</td>
                <td className="px-4 py-3 text-ink-muted">
                  {rule.country || t("monetisation.default_rule")}
                </td>
                <td className="px-4 py-3 text-ink-muted">{rule.tax_name}</td>
                <td className="px-4 py-3 text-end text-ink">{(rule.rate_bps / 100).toFixed(2)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={open}
        onOpenChange={setOpen}
        title={t("monetisation.tab_taxes")}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button size="sm" loading={saving} onClick={submit}>
              {t("common.save")}
            </Button>
          </>
        }
      >
        <div className="mt-4 space-y-3">
          <label className="block text-sm text-ink-muted">
            {t("monetisation.billing_company")}
            <Select
              className="mt-1"
              value={form.billing_entity_id}
              onValueChange={(value) => setForm((current) => ({ ...current, billing_entity_id: value }))}
              options={billings.map((row) => ({ value: row.id, label: row.legal_name }))}
            />
          </label>
          <label className="block text-sm text-ink-muted">
            {t("monetisation.country")}
            <Input
              value={form.country}
              maxLength={2}
              placeholder="IN"
              onChange={(event) => setForm((current) => ({ ...current, country: event.target.value }))}
              className="mt-1 w-24 uppercase"
            />
          </label>
          <label className="block text-sm text-ink-muted">
            {t("monetisation.tax_name")}
            <Input
              value={form.tax_name}
              onChange={(event) => setForm((current) => ({ ...current, tax_name: event.target.value }))}
              className="mt-1"
            />
          </label>
          <label className="block text-sm text-ink-muted">
            {t("monetisation.rate_percent")}
            <Input
              inputMode="decimal"
              value={form.rate_percent}
              onChange={(event) => setForm((current) => ({ ...current, rate_percent: event.target.value }))}
              className="mt-1 w-28"
            />
          </label>
        </div>
      </Modal>
    </div>
  );
}

export default TaxRulesTab;