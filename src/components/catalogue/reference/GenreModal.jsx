import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/DsModal";
import { Button } from "@/components/ui/DsButton";
import { Input, Switch } from "@/components/ui/DsFields";
import { GENRES_KEY } from "@/hooks/useCatalogueReference";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { t } from "@/i18n";

/** Create or edit one genre. */
export function GenreModal({ open, onOpenChange, genre }) {
  const [form, setForm] = useState({ name: "", is_active: true });
  const save = useServiceMutation(catalogueService.upsertGenre, {
    successMessageKey: "catalogue.genre.saved",
    invalidateKeys: [GENRES_KEY],
  });

  useEffect(() => {
    if (!open) return;
    setForm({ name: genre?.name ?? "", is_active: genre?.is_active !== false });
  }, [open, genre]);

  const submit = async () => {
    await save.mutateAsync({ id: genre?.id, name: form.name, is_active: form.is_active });
    onOpenChange(false);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t(genre ? "catalogue.genre.edit_title" : "catalogue.genre.new_title")}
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
          <span className="text-[13px] text-ink-muted">{t("catalogue.genre.name")}</span>
          <Input
            value={form.name}
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            placeholder={t("catalogue.genre.name_placeholder")}
          />
        </label>
        <Switch
          checked={form.is_active}
          onCheckedChange={(checked) => setForm((current) => ({ ...current, is_active: checked }))}
          label={t("catalogue.common.active")}
        />
      </div>
    </Modal>
  );
}

export default GenreModal;