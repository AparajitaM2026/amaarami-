import { useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { Input, Switch } from "@/components/ui/DsFields";
import { t } from "@/i18n";

const EMPTY = { id: "", name: "", description: "", icon: "LifeBuoy", sort_order: 0, is_active: true };

/** Create or edit a help-centre category. */
export function CategoryEditorModal({ open, onOpenChange, value, busy, onSave }) {
  const [draft, setDraft] = useState(value ?? EMPTY);
  const [error, setError] = useState("");
  const set = (patch) => setDraft((current) => ({ ...current, ...patch }));

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={draft.id ? t("adminHelp.edit_category") : t("adminHelp.new_category")}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            loading={busy}
            onClick={async () => {
              setError("");
              try {
                await onSave(draft);
                onOpenChange(false);
              } catch (saveError) {
                setError(saveError?.message ?? "");
              }
            }}
          >
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Input
          value={draft.name}
          maxLength={80}
          placeholder={t("adminHelp.category_name")}
          onChange={(event) => set({ name: event.target.value })}
        />
        <Input
          value={draft.description}
          maxLength={300}
          placeholder={t("adminHelp.summary")}
          onChange={(event) => set({ description: event.target.value })}
        />
        <Input
          value={draft.icon}
          placeholder={t("adminHelp.icon")}
          onChange={(event) => set({ icon: event.target.value })}
        />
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

export default CategoryEditorModal;