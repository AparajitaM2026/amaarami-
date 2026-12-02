import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/DsModal";
import { Button } from "@/components/ui/DsButton";
import { Input, Select } from "@/components/ui/DsFields";
import { TAGS_KEY } from "@/hooks/useCatalogueReference";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { TAG_TYPE } from "@/domain/enums";
import { t } from "@/i18n";

/** Create or edit one tag. */
export function TagModal({ open, onOpenChange, tag }) {
  const [form, setForm] = useState({ name: "", tag_type: "mood" });
  const save = useServiceMutation(catalogueService.upsertTag, {
    successMessageKey: "catalogue.tag.saved",
    invalidateKeys: [TAGS_KEY],
  });

  useEffect(() => {
    if (!open) return;
    setForm({ name: tag?.name ?? "", tag_type: tag?.tag_type ?? "mood" });
  }, [open, tag]);

  const submit = async () => {
    await save.mutateAsync({ id: tag?.id, name: form.name, tag_type: form.tag_type });
    onOpenChange(false);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t(tag ? "catalogue.tag.edit_title" : "catalogue.tag.new_title")}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button onClick={submit} loading={save.isPending}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.tag.name")}</span>
          <Input
            value={form.name}
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.tag.type")}</span>
          <Select
            value={form.tag_type}
            onValueChange={(value) => setForm((current) => ({ ...current, tag_type: value }))}
            options={TAG_TYPE.map((value) => ({ value, label: t(`catalogue.tag_type.${value}`) }))}
          />
        </label>
      </div>
    </Modal>
  );
}

export default TagModal;