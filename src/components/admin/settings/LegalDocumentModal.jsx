import { useEffect, useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { Input, Select, Textarea } from "@/components/ui/DsFields";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { legalService } from "@/services/legalService";
import { ADMIN_LEGAL_KEY } from "@/hooks/useLegalDocuments";
import { useAdminMarkets } from "@/hooks/useAdminMarkets";
import { LEGAL_DOC_TYPE } from "@/domain/enums";
import { t } from "@/i18n";

const LABEL = "text-[12px] font-medium uppercase tracking-[0.06em] text-ink-muted";

/** Create or edit one legal document version (Markdown body). */
export function LegalDocumentModal({ document, open, onOpenChange }) {
  const isNew = !document?.id;
  const markets = useAdminMarkets();
  const marketCodes = (markets.data?.items ?? []).map((row) => row.code);
  const [form, setForm] = useState({
    doc_type: LEGAL_DOC_TYPE[0],
    market: "",
    version: "",
    body: "",
  });
  const [error, setError] = useState("");

  const save = useServiceMutation(legalService.upsert, {
    successMessageKey: "admin.legal_page.saved",
    invalidateKeys: [ADMIN_LEGAL_KEY, ["legal", "document"]],
  });

  useEffect(() => {
    if (!open) return;
    setError("");
    setForm(
      document?.id
        ? {
            doc_type: document.doc_type,
            market: document.market ?? "",
            version: document.version ?? "",
            body: document.body ?? "",
          }
        : { doc_type: LEGAL_DOC_TYPE[0], market: "", version: "", body: "" },
    );
  }, [open, document]);

  const update = (patch) => setForm((current) => ({ ...current, ...patch }));

  async function handleSave() {
    if (!form.body.trim()) return setError(t("admin.legal_page.body_required"));
    setError("");
    await save.mutateAsync({ id: document?.id, ...form });
    onOpenChange(false);
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={isNew ? t("admin.legal_page.title_new") : t("admin.legal_page.title_edit")}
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
            <span className={LABEL}>{t("admin.legal_page.doc_type")}</span>
            <Select
              value={form.doc_type}
              disabled={!isNew}
              onValueChange={(value) => update({ doc_type: value })}
              options={LEGAL_DOC_TYPE.map((value) => ({
                value,
                label: t(`legal.types.${value}`),
              }))}
            />
          </div>
          <div className="space-y-1.5">
            <span className={LABEL}>{t("admin.legal_page.market")}</span>
            <Select
              value={form.market}
              disabled={!isNew}
              onValueChange={(value) => update({ market: value })}
              placeholder={t("admin.legal_page.market")}
              options={marketCodes.map((value) => ({ value, label: value }))}
            />
          </div>
          <div className="space-y-1.5">
            <span className={LABEL}>{t("admin.legal_page.version")}</span>
            <Input
              value={form.version}
              placeholder="draft-2"
              onChange={(event) => update({ version: event.target.value })}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <span className={LABEL}>{t("admin.legal_page.body")}</span>
          <Textarea
            rows={12}
            value={form.body}
            className="min-h-[240px] font-mono text-[13px]"
            onChange={(event) => update({ body: event.target.value })}
          />
        </div>

        {error ? (
          <p role="alert" className="text-[13px] text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

export default LegalDocumentModal;