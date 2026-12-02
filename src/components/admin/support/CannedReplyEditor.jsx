import { useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { Input, Select, Switch, Textarea } from "@/components/ui/DsFields";
import { categoryOptions } from "@/components/admin/support/ticketMeta";
import { t } from "@/i18n";

const EMPTY = { id: "", title: "", body: "", category: "other", is_active: true };

/** Create or edit one canned reply. */
export function CannedReplyEditor({ open, onOpenChange, value, busy, onSave }) {
  const [draft, setDraft] = useState(value ?? EMPTY);
  const [error, setError] = useState("");

  const set = (patch) => setDraft((current) => ({ ...current, ...patch }));

  const save = async () => {
    setError("");
    try {
      await onSave(draft);
      onOpenChange(false);
    } catch (saveError) {
      setError(saveError?.message ?? "");
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={draft.id ? t("adminCanned.edit") : t("adminCanned.new")}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button loading={busy} onClick={save}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Input
          value={draft.title}
          maxLength={120}
          placeholder={t("adminCanned.name")}
          onChange={(event) => set({ title: event.target.value })}
        />
        <Select
          value={draft.category}
          onValueChange={(next) => set({ category: next })}
          options={categoryOptions()}
        />
        <Textarea
          rows={8}
          value={draft.body}
          maxLength={5000}
          placeholder={t("adminCanned.body")}
          onChange={(event) => set({ body: event.target.value })}
        />
        <p className="text-[12px] text-ink-subtle">{t("adminCanned.placeholders")}</p>
        <Switch
          label={t("adminCanned.active")}
          checked={draft.is_active !== false}
          onCheckedChange={(checked) => set({ is_active: Boolean(checked) })}
        />
        {error ? <p className="text-[13px] text-danger">{error}</p> : null}
      </div>
    </Modal>
  );
}

export default CannedReplyEditor;