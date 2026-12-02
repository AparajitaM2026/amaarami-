import { useState } from "react";
import { Modal } from "@/components/ui/DsModal";
import { Button } from "@/components/ui/DsButton";
import { Input } from "@/components/ui/DsFields";
import { Badge } from "@/components/ui/DsBadge";
import { useTranslationMutations } from "@/hooks/useTranslations";
import { t } from "@/i18n";

const KIND_VARIANT = { create: "info", update: "warning" };

/**
 * JSON import for one language: the file is validated against the English
 * sources first (unknown keys, lost placeholders), and what would change is
 * shown before anything is written.
 */
export function ImportDialog({ open, onOpenChange, language, sources, onApplied }) {
  const { importPreview, importApply } = useTranslationMutations();
  const [entries, setEntries] = useState(null);
  const [fileName, setFileName] = useState("");
  const [parseError, setParseError] = useState("");
  const [plan, setPlan] = useState(null);

  const reset = () => {
    setEntries(null);
    setFileName("");
    setParseError("");
    setPlan(null);
  };

  const read = async (file) => {
    reset();
    if (!file) return;
    setFileName(file.name);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const flat =
        parsed && typeof parsed === "object" && !Array.isArray(parsed)
          ? parsed
          : Object.fromEntries(
              (Array.isArray(parsed) ? parsed : []).map((row) => [row.key, row.value ?? row.text ?? ""]),
            );
      setEntries(flat);
      const preview = await importPreview.mutateAsync({ language, entries: flat });
      setPlan(preview);
    } catch (error) {
      setParseError(error?.message ?? t("adminI18n.import.parse_error"));
    }
  };

  const apply = async () => {
    if (!entries) return;
    await importApply.mutateAsync({ language, entries });
    onApplied?.();
    onOpenChange(false);
    reset();
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) reset();
      }}
      size="lg"
      title={t("adminI18n.import.title")}
      description={t("adminI18n.import.body")}
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            loading={importApply.isPending}
            disabled={!plan?.changes?.length}
            onClick={apply}
          >
            {t("adminI18n.import.apply", { count: plan?.changes?.length ?? 0 })}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <div>
          <label htmlFor="translation-import-file" className="mb-1.5 block text-[12px] text-ink-muted">
            {t("adminI18n.import.file")}
          </label>
          <Input
            id="translation-import-file"
            type="file"
            accept="application/json,.json"
            aria-label={t("adminI18n.import.file")}
            onChange={(event) => read(event.target.files?.[0])}
            className="h-11 cursor-pointer py-2"
          />
          {fileName ? <p className="mt-1 text-[12px] text-ink-subtle" dir="ltr">{fileName}</p> : null}
        </div>

        {parseError ? <p className="text-[12px] text-danger">{parseError}</p> : null}

        {plan ? (
          <div className="space-y-3">
            <p className="text-[12px] text-ink-muted">
              {t("adminI18n.import.summary", {
                changes: plan.changes?.length ?? 0,
                invalid: plan.invalid?.length ?? 0,
              })}
            </p>

            {plan.invalid?.length ? (
              <div className="max-h-32 overflow-y-auto rounded-field border border-danger/30 bg-danger/10 p-2">
                <ul className="space-y-0.5">
                  {plan.invalid.map((row) => (
                    <li key={row.key} className="text-[12px] text-ink-muted" dir="ltr">
                      <code>{row.key}</code> — {row.reason}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {plan.changes?.length ? (
              <div className="max-h-64 overflow-y-auto rounded-field border border-line">
                <table className="w-full border-collapse text-[12px]">
                  <thead>
                    <tr className="bg-surface text-ink-subtle">
                      <th className="px-2 py-1.5 text-start">{t("adminI18n.table.key")}</th>
                      <th className="px-2 py-1.5 text-start">{t("adminI18n.import.after")}</th>
                      <th className="px-2 py-1.5 text-start">{t("adminI18n.table.status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.changes.slice(0, 200).map((row) => (
                      <tr key={row.key} className="border-t border-line/60">
                        <td className="px-2 py-1.5">
                          <code className="break-all text-ink-muted" dir="ltr">{row.key}</code>
                        </td>
                        <td className="px-2 py-1.5 text-ink">{row.after}</td>
                        <td className="px-2 py-1.5">
                          <Badge variant={KIND_VARIANT[row.kind] ?? "neutral"}>
                            {t(`adminI18n.import.kind.${row.kind}`)}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </Modal>
  );
}

export default ImportDialog;